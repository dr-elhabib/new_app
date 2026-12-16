import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type GroupCreateInput,
  type GroupRow,
  type GroupView,
  type InterviewView,
  todayInAlgiers,
} from '@oriachad/shared';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import { DomainEvent } from '../common/events.types';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { UnitOfWork } from '../db/unit-of-work';
import {
  classes,
  enrollments,
  guidanceGroupMembers,
  guidanceGroups,
  interviewAttendance,
  interviews,
  students,
} from '../db/schema/index';
import { GroupsRepository } from './groups.repository';
import { InterviewsService } from './interviews.service';

type Group = typeof guidanceGroups.$inferSelect;

@Injectable()
export class GroupsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly uow: UnitOfWork,
    private readonly groupsRepo: GroupsRepository,
    private readonly interviewsService: InterviewsService,
    private readonly events: AppEvents,
  ) {}

  async list(
    scope: OwnerScope,
    query?: {
      q?: string;
      source?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<{ items: GroupRow[]; total: number } | GroupRow[]> {
    const page = Math.max(1, Number(query?.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query?.limit || 50)));
    const offset = (page - 1) * limit;

    const conditions = [ownedBy(guidanceGroups, scope), isNull(guidanceGroups.archivedAt)];
    if (query?.source) {
      conditions.push(eq(guidanceGroups.source, query.source as 'CLASS' | 'LIST' | 'DIAGNOSIS' | 'ANALYSIS'));
    }
    if (query?.q) {
      conditions.push(sql`${guidanceGroups.nameAr} ilike ${'%' + query.q.trim() + '%'}`);
    }

    const orderDirection = query?.sortOrder === 'asc' ? asc : desc;
    let orderClause = orderDirection(guidanceGroups.id);
    if (query?.sortBy === 'nameAr') {
      orderClause = orderDirection(guidanceGroups.nameAr);
    } else if (query?.sortBy === 'source') {
      orderClause = orderDirection(guidanceGroups.source);
    }

    if (!query?.page && !query?.limit) {
      const all = await this.db
        .select()
        .from(guidanceGroups)
        .where(and(...conditions))
        .orderBy(orderClause);
      return Promise.all(all.map((g) => this.row(g)));
    }

    const [groups, [countRow]] = await Promise.all([
      this.db
        .select()
        .from(guidanceGroups)
        .where(and(...conditions))
        .orderBy(orderClause)
        .limit(limit)
        .offset(offset),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(guidanceGroups)
        .where(and(...conditions)),
    ]);

    return {
      items: await Promise.all(groups.map((g) => this.row(g))),
      total: Number(countRow?.count ?? 0),
    };
  }

  async create(scope: OwnerScope, input: GroupCreateInput): Promise<GroupView> {
    let studentIds: number[];
    if (input.source === 'LIST') {
      studentIds = await this.ownedStudents(scope, input.studentIds);
    } else if (input.source === 'CLASS') {
      const owned = await this.db
        .select({ id: classes.id })
        .from(classes)
        .where(and(ownedBy(classes, scope), inArray(classes.id, input.classIds)));
      if (owned.length !== new Set(input.classIds).size) throw new AppError(ErrorCode.NOT_FOUND);
      const rows = await this.db
        .select({ id: students.id })
        .from(enrollments)
        .innerJoin(students, eq(students.id, enrollments.studentId))
        .where(
          and(
            inArray(enrollments.classId, input.classIds),
            eq(enrollments.schoolYearId, scope.yearId),
            eq(students.status, 'ACTIVE'),
          ),
        );
      studentIds = rows.map((r) => r.id);
    } else {
      studentIds = await this.studentsWithLatestDiagnosis(scope, input.diagnosisId);
    }

    const group = await this.uow.execute(async (tx) => {
      const inserted = await this.groupsRepo.insert(tx, {
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        nameAr: input.nameAr,
        source: input.source,
        diagnosisId: input.source === 'DIAGNOSIS' ? input.diagnosisId : null,
      });
      await this.groupsRepo.addMembers(tx, inserted.id, studentIds);
      return inserted;
    });
    await this.events.emitDomain(DomainEvent.GROUP_CREATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      groupId: group.id,
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/casework/groups',
    });
    return this.get(scope, group.id);
  }

  /**
   * Find-or-create the group an analysis rule proposes, keyed by (sourceRef, ruleKey),
   * so two rules never share one group (bug 3); missing members are added.
   */
  async upsertForRule(
    tx: Database,
    scope: OwnerScope,
    input: { sourceRef: string; ruleKey: string; nameAr: string; studentIds: number[] },
  ): Promise<number> {
    await tx
      .insert(guidanceGroups)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        nameAr: input.nameAr,
        source: 'ANALYSIS',
        sourceRef: input.sourceRef,
        sourceRuleKey: input.ruleKey,
      })
      .onConflictDoNothing();
    const [group] = await tx
      .select({ id: guidanceGroups.id, archivedAt: guidanceGroups.archivedAt })
      .from(guidanceGroups)
      .where(
        and(
          ownedBy(guidanceGroups, scope),
          eq(guidanceGroups.sourceRef, input.sourceRef),
          eq(guidanceGroups.sourceRuleKey, input.ruleKey),
        ),
      );
    if (group?.archivedAt) {
      await tx
        .update(guidanceGroups)
        .set({ archivedAt: null, nameAr: input.nameAr })
        .where(and(ownedBy(guidanceGroups, scope), eq(guidanceGroups.id, group.id)));
    }
    await this.groupsRepo.addMembers(tx, group!.id, input.studentIds);
    return group!.id;
  }

  /** Active guidance groups already created from `sourceRef`, keyed by `ruleId` string. */
  findCreatedBySourceRef(scope: OwnerScope, sourceRef: string): Promise<Record<string, number>> {
    return this.groupsRepo.findCreatedBySourceRef(this.db, scope, sourceRef);
  }

  async get(scope: OwnerScope, id: number): Promise<GroupView> {
    const group = await this.findOwned(scope, id);
    const members = await this.db
      .select({
        studentId: students.id,
        fullName: students.fullName,
        classCode: classes.code,
      })
      .from(guidanceGroupMembers)
      .innerJoin(students, eq(students.id, guidanceGroupMembers.studentId))
      .leftJoin(
        enrollments,
        and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, scope.yearId)),
      )
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(eq(guidanceGroupMembers.groupId, id))
      .orderBy(asc(students.fullName));
    const sessionRows = await this.db
      .select({
        id: interviews.id,
        number: interviews.number,
        status: interviews.status,
        conductedAt: interviews.conductedAt,
        scheduledAt: interviews.scheduledAt,
      })
      .from(interviews)
      .where(and(eq(interviews.groupId, id), isNull(interviews.archivedAt)))
      .orderBy(desc(interviews.id));
    const attendance = sessionRows.length
      ? await this.db
          .select()
          .from(interviewAttendance)
          .where(
            inArray(
              interviewAttendance.interviewId,
              sessionRows.map((s) => s.id),
            ),
          )
      : [];
    return {
      ...(await this.row(group)),
      diagnosisId: group.diagnosisId,
      members,
      sessions: sessionRows.map((s) => {
        const at = s.conductedAt ?? s.scheduledAt;
        return {
          interviewId: s.id,
          number: s.number,
          status: s.status,
          date: at ? todayInAlgiers(at) : null,
          attendance: attendance
            .filter((a) => a.interviewId === s.id)
            .map((a) => ({ studentId: a.studentId, present: a.present })),
        };
      }),
    };
  }

  async setMembers(scope: OwnerScope, id: number, studentIds: number[]): Promise<GroupView> {
    await this.findOwned(scope, id);
    const owned = await this.ownedStudents(scope, studentIds);
    await this.uow.execute(async (tx) => {
      await this.groupsRepo.replaceMembers(tx, id, owned);
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/casework/groups',
    });
    return this.get(scope, id);
  }

  /** A GROUP interview for every current member; attendance is recorded when it is conducted. */
  async newSession(scope: OwnerScope, id: number): Promise<InterviewView> {
    await this.findOwned(scope, id);
    const members = await this.db
      .select({ studentId: guidanceGroupMembers.studentId })
      .from(guidanceGroupMembers)
      .where(eq(guidanceGroupMembers.groupId, id));
    return this.interviewsService.create(scope, {
      kind: 'GROUP',
      groupId: id,
      studentIds: members.map((m) => m.studentId),
    });
  }

  async archive(scope: OwnerScope, id: number): Promise<void> {
    await this.findOwned(scope, id);
    await this.groupsRepo.update(this.db, scope, id, {
      archivedAt: new Date(),
      updatedAt: new Date(),
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/casework/groups',
    });
  }

  private async row(g: Group): Promise<GroupRow> {
    const [counts] = await this.db
      .select({
        members: sql<number>`(select count(*)::int from ${guidanceGroupMembers} where ${guidanceGroupMembers.groupId} = ${g.id})`,
        sessions: sql<number>`(select count(*)::int from ${interviews} where ${interviews.groupId} = ${g.id} and ${interviews.archivedAt} is null)`,
      })
      .from(guidanceGroups)
      .where(eq(guidanceGroups.id, g.id));
    return {
      id: g.id,
      nameAr: g.nameAr,
      source: g.source,
      membersCount: counts?.members ?? 0,
      sessionsCount: counts?.sessions ?? 0,
    };
  }

  private async findOwned(scope: OwnerScope, id: number): Promise<Group> {
    const g = await this.groupsRepo.findOwnedById(this.db, scope, id);
    if (!g) throw new AppError(ErrorCode.NOT_FOUND);
    return g;
  }

  /** The given ids, all owned by the adviser; any foreign id → 404. */
  private async ownedStudents(scope: OwnerScope, ids: number[]): Promise<number[]> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return [];
    const rows = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.adviserId, scope.adviserId), inArray(students.id, unique)));
    if (rows.length !== unique.length) throw new AppError(ErrorCode.NOT_FOUND);
    return unique;
  }

  /** Students whose latest DONE interview this year carries the diagnosis. */
  private async studentsWithLatestDiagnosis(scope: OwnerScope, diagnosisId: number): Promise<number[]> {
    const done = await this.db
      .select({
        studentId: interviews.studentId,
        diagnosis: interviews.diagnosisSnapshot,
        conductedAt: interviews.conductedAt,
        id: interviews.id,
      })
      .from(interviews)
      .where(and(ownedBy(interviews, scope), eq(interviews.status, 'DONE'), isNull(interviews.archivedAt)))
      .orderBy(desc(interviews.conductedAt), desc(interviews.id));
    const latest = new Map<number, number | null>();
    for (const i of done) {
      if (i.studentId === null || latest.has(i.studentId)) continue;
      latest.set(i.studentId, i.diagnosis?.id ?? null);
    }
    return [...latest].filter(([, d]) => d === diagnosisId).map(([s]) => s);
  }
}
