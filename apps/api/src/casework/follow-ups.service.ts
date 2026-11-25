import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type FollowUpCloseInput,
  type FollowUpCreateInput,
  type FollowUpRow,
  type FollowUpUpdateInput,
  type InterviewView,
  type TimelineEntry,
  todayInAlgiers,
} from '@oriachad/shared';
import { and, asc, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { UnitOfWork } from '../db/unit-of-work';
import {
  diagnoses,
  followUps,
  grades,
  guidanceGroupMembers,
  guidanceGroups,
  interviews,
  students,
  terms,
} from '../db/schema/index';
import { FollowUpsRepository } from './follow-ups.repository';
import { InterviewsService } from './interviews.service';

/** Days without a done interview after which an open follow-up is "متوقفة". */
export const INACTIVITY_DAYS = 30;

/** YYYY-MM-DD minus n calendar days. */
export function daysBefore(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!) - n * 86400000).toISOString().slice(0, 10);
}

type FollowUp = typeof followUps.$inferSelect;

@Injectable()
export class FollowUpsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly uow: UnitOfWork,
    private readonly followUpsRepo: FollowUpsRepository,
    private readonly interviewsService: InterviewsService,
    private readonly events: AppEvents,
  ) {}

  async create(scope: OwnerScope, input: FollowUpCreateInput): Promise<FollowUpRow> {
    const kind = input.kind ?? 'INDIVIDUAL';

    if (kind === 'INDIVIDUAL') {
      if (!input.studentId) throw new AppError(ErrorCode.VALIDATION, { field: 'studentId' });
      const [student] = await this.db
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.id, input.studentId), eq(students.adviserId, scope.adviserId)));
      if (!student) throw new AppError(ErrorCode.NOT_FOUND);
    } else {
      if (!input.groupId) throw new AppError(ErrorCode.VALIDATION, { field: 'groupId' });
      const [group] = await this.db
        .select({ id: guidanceGroups.id })
        .from(guidanceGroups)
        .where(and(eq(guidanceGroups.id, input.groupId), ownedBy(guidanceGroups, scope)));
      if (!group) throw new AppError(ErrorCode.NOT_FOUND);
    }

    const today = todayInAlgiers();

    const row = await this.uow.execute(async (tx) => {
      const num = await this.followUpsRepo.getNextNumber(tx, scope);
      const titleAr = input.titleAr?.trim() || `المتابعة رقم ${num}`;

      const created = await this.followUpsRepo.insert(tx, {
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        number: num,
        kind,
        studentId: kind === 'INDIVIDUAL' ? input.studentId! : null,
        groupId: kind === 'GROUP' ? input.groupId! : null,
        diagnosisId: input.diagnosisId ?? null,
        titleAr,
        description: input.description ?? null,
        resourceUrl: input.resourceUrl ?? null,
        openedOn: today,
        lastActivityOn: today,
      });

      if (input.fromInterviewId) {
        const linked = await this.followUpsRepo.linkInterview(
          tx,
          scope,
          created.id,
          input.fromInterviewId,
          kind === 'INDIVIDUAL' ? { studentId: input.studentId! } : { groupId: input.groupId! },
        );
        if (!linked) throw new AppError(ErrorCode.NOT_FOUND, { field: 'fromInterviewId' });
      }

      return created;
    });

    await this.events.emitAsync('followup.created', {
      followUpId: row.id,
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
    });

    return (await this.rows(scope, row.id))[0]!;
  }

  async list(
    scope: OwnerScope,
    query?: {
      q?: string;
      status?: string;
      kind?: string;
      stale?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<{ items: FollowUpRow[]; total: number; stats: { total: number; closed: number } } | FollowUpRow[]> {
    const page = Math.max(1, Number(query?.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query?.limit || 50)));
    const offset = (page - 1) * limit;

    const staleBefore = daysBefore(todayInAlgiers(), INACTIVITY_DAYS - 1);
    const conditions = [ownedBy(followUps, scope), isNull(followUps.archivedAt)];

    if (query?.status === 'CLOSED') {
      conditions.push(sql`${followUps.status} != 'OPEN'`);
    } else if (query?.status) {
      conditions.push(eq(followUps.status, query.status as 'OPEN' | 'RESOLVED' | 'REFERRED'));
    }
    if (query?.kind) {
      conditions.push(eq(followUps.kind, query.kind as 'INDIVIDUAL' | 'GROUP'));
    }
    if (query?.stale === 'true') {
      conditions.push(sql`${followUps.lastActivityOn} < ${staleBefore}`);
    } else if (query?.stale === 'false') {
      conditions.push(sql`${followUps.lastActivityOn} >= ${staleBefore}`);
    }
    if (query?.q) {
      const q = query.q.trim();
      conditions.push(
        or(
          ilike(followUps.titleAr, `%${q}%`),
          ilike(students.fullName, `%${q}%`),
          ilike(guidanceGroups.nameAr, `%${q}%`),
          sql`cast(${followUps.number} as text) ilike ${'%' + q + '%'}`,
        )!,
      );
    }

    const baseQuery = this.db
      .select({
        fu: followUps,
        studentName: students.fullName,
        groupName: guidanceGroups.nameAr,
        diagnosisTitle: diagnoses.titleAr,
        diagnosisCategory: diagnoses.categoryAr,
      })
      .from(followUps)
      .leftJoin(students, eq(students.id, followUps.studentId))
      .leftJoin(guidanceGroups, eq(guidanceGroups.id, followUps.groupId))
      .leftJoin(diagnoses, eq(diagnoses.id, followUps.diagnosisId))
      .where(and(...conditions));

    const scopeConditions = [ownedBy(followUps, scope), isNull(followUps.archivedAt)];

    const orderDirection = query?.sortOrder === 'asc' ? asc : desc;
    let orderClauses = [orderDirection(followUps.lastActivityOn), orderDirection(followUps.id)];
    if (query?.sortBy === 'openedOn') {
      orderClauses = [orderDirection(followUps.openedOn), orderDirection(followUps.id)];
    } else if (query?.sortBy === 'titleAr') {
      orderClauses = [orderDirection(followUps.titleAr), orderDirection(followUps.id)];
    } else if (query?.sortBy === 'number') {
      orderClauses = [orderDirection(followUps.number), orderDirection(followUps.id)];
    } else if (query?.sortBy === 'status') {
      orderClauses = [orderDirection(followUps.status), orderDirection(followUps.id)];
    }

    const [rows, [countRow], [statsRow]] = await Promise.all([
      baseQuery
        .orderBy(...orderClauses)
        .limit(limit)
        .offset(offset),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(followUps)
        .leftJoin(students, eq(students.id, followUps.studentId))
        .leftJoin(guidanceGroups, eq(guidanceGroups.id, followUps.groupId))
        .where(and(...conditions)),
      this.db
        .select({
          total: sql<number>`count(*)`,
          closed: sql<number>`sum(case when ${followUps.status} != 'OPEN' then 1 else 0 end)`,
        })
        .from(followUps)
        .where(and(...scopeConditions)),
    ]);

    const items = rows.map(({ fu, studentName, groupName, diagnosisTitle, diagnosisCategory }) => ({
      id: fu.id,
      number: fu.number,
      kind: fu.kind,
      studentId: fu.studentId,
      studentName: studentName ?? null,
      groupId: fu.groupId,
      groupName: groupName ?? null,
      diagnosisId: fu.diagnosisId,
      diagnosisTitle: diagnosisTitle ?? null,
      diagnosisCategory: diagnosisCategory ?? null,
      titleAr: fu.titleAr,
      description: fu.description,
      resourceUrl: fu.resourceUrl,
      status: fu.status,
      openedOn: fu.openedOn,
      closedOn: fu.closedOn,
      lastActivityOn: fu.lastActivityOn,
      stale: fu.status === 'OPEN' && fu.lastActivityOn < staleBefore,
    }));

    if (!query?.page && !query?.limit) {
      return items;
    }

    return {
      items,
      total: Number(countRow?.count ?? 0),
      stats: {
        total: Number(statsRow?.total ?? 0),
        closed: Number(statsRow?.closed ?? 0),
      },
    };
  }

  /** A new interview for the follow-up's target, already linked to it. */
  async newInterview(scope: OwnerScope, id: number): Promise<InterviewView> {
    const fu = await this.findOwned(scope, id);
    if (fu.status !== 'OPEN') throw new AppError(ErrorCode.CONFLICT);

    if (fu.kind === 'GROUP') {
      const members = await this.db
        .select({ studentId: guidanceGroupMembers.studentId })
        .from(guidanceGroupMembers)
        .where(eq(guidanceGroupMembers.groupId, fu.groupId!));
      return this.interviewsService.create(
        scope,
        {
          kind: 'GROUP',
          groupId: fu.groupId,
          diagnosisId: fu.diagnosisId,
          studentIds: members.map((m) => m.studentId),
        },
        { followUpId: fu.id },
      );
    }
    return this.interviewsService.create(
      scope,
      { kind: 'INDIVIDUAL', studentId: fu.studentId, diagnosisId: fu.diagnosisId },
      { followUpId: fu.id },
    );
  }

  async update(scope: OwnerScope, id: number, input: FollowUpUpdateInput): Promise<FollowUpRow> {
    await this.findOwned(scope, id);

    if (typeof input.diagnosisId === 'number') {
      const diag = await this.followUpsRepo.findAccessibleDiagnosis(
        this.db,
        scope,
        input.diagnosisId,
      );
      if (!diag) throw new AppError(ErrorCode.NOT_FOUND, { field: 'diagnosisId' });
    }

    const patch: Partial<typeof followUps.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.titleAr !== undefined) patch.titleAr = input.titleAr.trim();
    if (input.description !== undefined) patch.description = input.description;
    if (input.diagnosisId !== undefined) patch.diagnosisId = input.diagnosisId;
    if (input.resourceUrl !== undefined) patch.resourceUrl = input.resourceUrl;

    await this.followUpsRepo.update(this.db, scope, id, patch);
    return (await this.rows(scope, id))[0]!;
  }

  async close(scope: OwnerScope, id: number, input: FollowUpCloseInput): Promise<FollowUpRow> {
    const fu = await this.findOwned(scope, id);
    if (fu.status !== 'OPEN') throw new AppError(ErrorCode.CONFLICT);
    await this.followUpsRepo.update(this.db, scope, id, {
      status: input.status,
      closeSummary: input.closeSummary,
      closedOn: todayInAlgiers(),
      updatedAt: new Date(),
    });
    return (await this.rows(scope, id))[0]!;
  }

  async delete(scope: OwnerScope, id: number): Promise<void> {
    const fu = await this.findOwned(scope, id);
    await this.uow.execute(async (tx) => {
      await this.followUpsRepo.unlinkInterviews(tx, fu.id);
      await this.followUpsRepo.delete(tx, scope, fu.id);
    });
    await this.events.emitAsync('followup.deleted', { followUpId: fu.id });
  }

  async timeline(scope: OwnerScope, id: number): Promise<TimelineEntry[]> {
    const fu = await this.findOwned(scope, id);
    const entries: TimelineEntry[] = [{ kind: 'OPENED', date: fu.openedOn, titleAr: fu.titleAr }];
    if (fu.closedOn && fu.status !== 'OPEN') {
      entries.push({
        kind: 'CLOSED',
        date: fu.closedOn,
        status: fu.status,
        summary: fu.closeSummary ?? '',
      });
    }

    const linked = await this.db
      .select({
        id: interviews.id,
        number: interviews.number,
        status: interviews.status,
        outcome: interviews.outcome,
        conductedAt: interviews.conductedAt,
        scheduledAt: interviews.scheduledAt,
        createdAt: interviews.createdAt,
        diagnosis: interviews.diagnosisSnapshot,
      })
      .from(interviews)
      .where(and(eq(interviews.followUpId, id), isNull(interviews.archivedAt)));
    for (const i of linked) {
      entries.push({
        kind: 'INTERVIEW',
        date: todayInAlgiers(i.conductedAt ?? i.scheduledAt ?? i.createdAt),
        interviewId: i.id,
        number: i.number,
        status: i.status,
        outcome: i.outcome ?? null,
        diagnosisTitle: i.diagnosis?.titleAr ?? null,
      });
    }

    // Term averages only for individual (student) follow-ups
    if (fu.studentId) {
      const marks = await this.db
        .select({ term: grades.term, mark: grades.mark })
        .from(grades)
        .where(and(eq(grades.studentId, fu.studentId), eq(grades.schoolYearId, fu.schoolYearId)));
      const termEnds = new Map(
        (
          await this.db
            .select({ term: terms.term, endsOn: terms.endsOn })
            .from(terms)
            .where(eq(terms.schoolYearId, fu.schoolYearId))
        ).map((t) => [t.term as string, t.endsOn]),
      );
      const byTerm = new Map<string, number[]>();
      for (const m of marks) {
        if (m.mark === null) continue;
        byTerm.set(m.term, [...(byTerm.get(m.term) ?? []), Number(m.mark)]);
      }
      for (const [term, values] of byTerm) {
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        entries.push({
          kind: 'TERM_AVERAGE',
          date: termEnds.get(term) ?? null,
          term,
          average: Math.round(mean * 100) / 100,
        });
      }
    }

    const rank = (e: TimelineEntry) => (e.kind === 'CLOSED' ? 0 : e.kind === 'OPENED' ? 2 : 1);
    return entries.sort((a, b) => {
      if (a.date === b.date) return rank(a) - rank(b);
      if (a.date === null) return 1;
      if (b.date === null) return -1;
      return a.date < b.date ? 1 : -1;
    });
  }

  /** One follow-up as a row; `NOT_FOUND` when it doesn't exist, is archived, or isn't the caller's. */
  async get(scope: OwnerScope, id: number): Promise<FollowUpRow> {
    const [row] = await this.rows(scope, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return row;
  }

  private async findOwned(scope: OwnerScope, id: number): Promise<FollowUp> {
    const row = await this.followUpsRepo.findOwnedById(this.db, scope, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return row;
  }

  private async rows(scope: OwnerScope, id?: number): Promise<FollowUpRow[]> {
    const staleBefore = daysBefore(todayInAlgiers(), INACTIVITY_DAYS - 1);
    const rows = await this.db
      .select({
        fu: followUps,
        studentName: students.fullName,
        groupName: guidanceGroups.nameAr,
        diagnosisTitle: diagnoses.titleAr,
        diagnosisCategory: diagnoses.categoryAr,
      })
      .from(followUps)
      .leftJoin(students, eq(students.id, followUps.studentId))
      .leftJoin(guidanceGroups, eq(guidanceGroups.id, followUps.groupId))
      .leftJoin(diagnoses, eq(diagnoses.id, followUps.diagnosisId))
      .where(
        and(
          ownedBy(followUps, scope),
          isNull(followUps.archivedAt),
          id ? eq(followUps.id, id) : undefined,
        ),
      )
      .orderBy(desc(followUps.lastActivityOn), desc(followUps.id));
    return rows.map(({ fu, studentName, groupName, diagnosisTitle, diagnosisCategory }) => ({
      id: fu.id,
      number: fu.number,
      kind: fu.kind,
      studentId: fu.studentId,
      studentName: studentName ?? null,
      groupId: fu.groupId,
      groupName: groupName ?? null,
      diagnosisId: fu.diagnosisId,
      diagnosisTitle: diagnosisTitle ?? null,
      diagnosisCategory: diagnosisCategory ?? null,
      titleAr: fu.titleAr,
      description: fu.description,
      resourceUrl: fu.resourceUrl,
      status: fu.status,
      openedOn: fu.openedOn,
      closedOn: fu.closedOn,
      lastActivityOn: fu.lastActivityOn,
      stale: fu.status === 'OPEN' && fu.lastActivityOn < staleBefore,
    }));
  }
}
