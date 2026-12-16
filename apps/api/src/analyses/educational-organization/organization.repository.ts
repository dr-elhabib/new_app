import { Inject, Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  ErrorCode,
  type HandledActionLink,
  type OrganizationOverride,
  type OrganizationSettingsBody,
  type OrganizationSettingsView,
  type OrganizationStation,
  rowKey as makeRowKey,
  type RowKey,
  type SchoolType,
  type StoredTermAverageSource,
} from '@oriachad/shared';
import { and, desc, eq, inArray, isNotNull, isNull, lt, max, sql } from 'drizzle-orm';
import type { OwnerScope } from '../../access/scope';
import type { Database, Executor } from '../../db/client';
import { DB } from '../../db/db.module';
import {
  adviserSpecialties,
  analysisRules,
  classes,
  curriculum,
  enrollments,
  establishments,
  followUps,
  grades,
  guidanceGroups,
  interviews,
  levels,
  organizationOverrides,
  organizationSettings,
  organizationSnapshotHistory,
  organizationSnapshots,
  type OrganizationSnapshotPayload,
  schoolYears,
  specialties,
  streams,
  students,
  termAverages,
  users,
} from '../../db/schema/index';

@Injectable()
export class OrganizationRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findSchoolType(executor: Executor, adviserId: number): Promise<SchoolType | null> {
    const [row] = await executor
      .select({ schoolType: users.schoolType })
      .from(users)
      .where(eq(users.id, adviserId));
    return row?.schoolType ?? null;
  }

  async findSchoolYearStartYear(executor: Executor, yearId: number): Promise<number> {
    const [row] = await executor
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, yearId));
    if (!row?.startsOn) return new Date().getUTCFullYear();
    return parseInt(row.startsOn.slice(0, 4), 10);
  }

  async findPreviousYearId(executor: Executor, yearId: number): Promise<number | null> {
    const [curr] = await executor
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, yearId));
    if (!curr) return null;
    const [prev] = await executor
      .select({ id: schoolYears.id })
      .from(schoolYears)
      .where(lt(schoolYears.startsOn, curr.startsOn))
      .orderBy(desc(schoolYears.startsOn))
      .limit(1);
    return prev?.id ?? null;
  }

  listLevels(executor: Executor, schoolType: 'MIDDLE' | 'SECONDARY') {
    return executor
      .select({ code: levels.code, orderIndex: levels.orderIndex, nameAr: levels.nameAr })
      .from(levels)
      .where(eq(levels.schoolType, schoolType))
      .orderBy(levels.orderIndex);
  }

  listStreams(executor: Executor) {
    return executor.select({ code: streams.code, nameAr: streams.nameAr }).from(streams);
  }

  listSpecialties(executor: Executor) {
    return executor
      .select({
        code: specialties.code,
        streamCode: streams.code,
        nameAr: specialties.nameAr,
        orderIndex: specialties.orderIndex,
      })
      .from(specialties)
      .innerJoin(streams, eq(streams.id, specialties.streamId))
      .where(isNull(specialties.retiredAt))
      .orderBy(specialties.orderIndex);
  }

  async listOfferedSpecialtyCodes(executor: Executor, scope: OwnerScope): Promise<string[]> {
    const rows = await executor
      .select({ code: specialties.code })
      .from(adviserSpecialties)
      .innerJoin(specialties, eq(specialties.id, adviserSpecialties.specialtyId))
      .where(eq(adviserSpecialties.adviserId, scope.adviserId));
    return rows.map((r) => r.code);
  }

  listClasses(executor: Executor, scope: OwnerScope) {
    return executor
      .select({
        id: classes.id,
        code: classes.code,
        levelCode: levels.code,
        streamCode: streams.code,
        specialtyCode: specialties.code,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .leftJoin(specialties, eq(specialties.id, classes.specialtyId))
      .where(and(eq(classes.adviserId, scope.adviserId), eq(classes.schoolYearId, scope.yearId)))
      .orderBy(classes.code);
  }

  async curriculumByLevelAndStream(
    executor: Executor,
  ): Promise<Record<string, Array<{ code: string; coefficient: number }>>> {
    const rows = await executor
      .select({
        levelCode: levels.code,
        streamCode: streams.code,
        code: curriculum.subjectCode,
        coefficient: curriculum.coefficient,
      })
      .from(curriculum)
      .innerJoin(levels, eq(levels.id, curriculum.levelId))
      .leftJoin(streams, eq(streams.id, curriculum.streamId));
    const out: Record<string, Array<{ code: string; coefficient: number }>> = {};
    for (const r of rows) {
      const key = `${r.levelCode}|${r.streamCode ?? ''}`;
      (out[key] ??= []).push({ code: r.code, coefficient: Number(r.coefficient) });
    }
    return out;
  }

  listEnrollmentsWithStudents(executor: Executor, scope: OwnerScope) {
    return executor
      .select({
        id: students.id,
        nameAr: students.fullName,
        classId: enrollments.classId,
        classCode: classes.code,
        levelCode: levels.code,
        streamCode: streams.code,
        specialtyCode: specialties.code,
        birthDate: students.birthDate,
        repeatCount: enrollments.repeatCount,
        status: students.status,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .leftJoin(specialties, eq(specialties.id, classes.specialtyId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
        ),
      );
  }

  listStationMarks(
    executor: Executor,
    scope: OwnerScope,
    station: OrganizationStation,
    studentIds: number[],
  ) {
    if (studentIds.length === 0) return Promise.resolve([]);
    const terms: Array<'T1' | 'T2'> = station === 'T1' ? ['T1'] : ['T1', 'T2'];
    return executor
      .select({
        studentId: grades.studentId,
        term: grades.term,
        subjectCode: grades.subjectCode,
        mark: grades.mark,
        isAbsent: grades.isAbsent,
      })
      .from(grades)
      .where(
        and(
          eq(grades.adviserId, scope.adviserId),
          eq(grades.schoolYearId, scope.yearId),
          inArray(grades.term, terms),
          inArray(grades.studentId, studentIds),
        ),
      );
  }

  async listStoredAverages(
    executor: Executor,
    scope: OwnerScope,
    station: OrganizationStation,
    studentIds: number[],
  ) {
    if (studentIds.length === 0) return [];
    const terms: Array<'T1' | 'T2'> = station === 'T1' ? ['T1'] : ['T1', 'T2'];
    const rows = await executor
      .select({
        studentId: termAverages.studentId,
        term: termAverages.term,
        average: termAverages.value,
        source: termAverages.source,
      })
      .from(termAverages)
      .where(
        and(
          eq(termAverages.adviserId, scope.adviserId),
          eq(termAverages.schoolYearId, scope.yearId),
          inArray(termAverages.term, terms),
          inArray(termAverages.studentId, studentIds),
        ),
      );
    return rows.map((r) => ({
      studentId: r.studentId,
      term: r.term as 'T1' | 'T2',
      average: Number(r.average),
      source: r.source as StoredTermAverageSource,
    }));
  }

  async countMovements(
    executor: Executor,
    scope: OwnerScope,
  ): Promise<Record<RowKey, { arrivals: number; transfersOut: number }>> {
    const [yr] = await executor
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId));
    const startsOn = yr?.startsOn ?? '1900-01-01';

    const rows = await executor
      .select({
        levelCode: levels.code,
        streamCode: streams.code,
        specialtyCode: specialties.code,
        enrolledOn: enrollments.enrolledOn,
        status: students.status,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .leftJoin(specialties, eq(specialties.id, classes.specialtyId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
        ),
      );

    const out: Record<RowKey, { arrivals: number; transfersOut: number }> = {};
    for (const r of rows) {
      const key = makeRowKey(r.levelCode, r.streamCode, r.specialtyCode);
      const entry = (out[key] ??= { arrivals: 0, transfersOut: 0 });
      if (r.enrolledOn && r.enrolledOn > startsOn && r.status === 'ACTIVE') {
        entry.arrivals++;
      }
      if (r.status === 'TRANSFERRED') {
        entry.transfersOut++;
      }
    }
    return out;
  }

  async listLastYearFlows(
    executor: Executor,
    scope: OwnerScope,
  ): Promise<Array<{ from: RowKey; to: RowKey; count: number }>> {
    const prevYearId = await this.findPreviousYearId(executor, scope.yearId);
    if (!prevYearId) return [];

    const prevEnrollments = await executor
      .select({
        studentId: enrollments.studentId,
        levelCode: levels.code,
        levelOrder: levels.orderIndex,
        streamCode: streams.code,
        specialtyCode: specialties.code,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .leftJoin(specialties, eq(specialties.id, classes.specialtyId))
      .where(
        and(
          eq(enrollments.schoolYearId, prevYearId),
          eq(students.adviserId, scope.adviserId),
        ),
      );

    if (prevEnrollments.length === 0) return [];
    const prevByStudent = new Map(prevEnrollments.map((p) => [p.studentId, p]));

    const currEnrollments = await executor
      .select({
        studentId: enrollments.studentId,
        levelCode: levels.code,
        levelOrder: levels.orderIndex,
        streamCode: streams.code,
        specialtyCode: specialties.code,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .leftJoin(specialties, eq(specialties.id, classes.specialtyId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
        ),
      );

    const counts = new Map<string, { from: RowKey; to: RowKey; count: number }>();
    for (const c of currEnrollments) {
      const p = prevByStudent.get(c.studentId);
      if (!p || c.levelOrder - p.levelOrder !== 1) continue;
      const from = makeRowKey(p.levelCode, p.streamCode, p.specialtyCode);
      const to = makeRowKey(c.levelCode, c.streamCode, c.specialtyCode);
      const k = `${from}=>${to}`;
      const existing = counts.get(k);
      if (existing) existing.count++;
      else counts.set(k, { from, to, count: 1 });
    }
    return [...counts.values()];
  }

  async findSettings(
    executor: Executor,
    scope: OwnerScope,
  ): Promise<OrganizationSettingsView | null> {
    const [row] = await executor
      .select()
      .from(organizationSettings)
      .where(
        and(
          eq(organizationSettings.adviserId, scope.adviserId),
          eq(organizationSettings.schoolYearId, scope.yearId),
        ),
      );
    if (!row) return null;
    return {
      body: row.body,
      version: row.version,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async upsertSettings(
    executor: Executor,
    scope: OwnerScope,
    body: OrganizationSettingsBody,
    expectedVersion?: number,
  ): Promise<OrganizationSettingsView> {
    const existing = await this.findSettings(executor, scope);
    const now = new Date();

    if (!existing) {
      if (expectedVersion !== undefined && expectedVersion !== 0) {
        throw new AppError(ErrorCode.CONFLICT, { details: { reason: 'SETTINGS_VERSION_MISMATCH' } });
      }
      const [inserted] = await executor
        .insert(organizationSettings)
        .values({
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          body,
          version: 1,
          updatedAt: now,
        })
        .returning();
      return {
        body: inserted!.body,
        version: inserted!.version,
        updatedAt: inserted!.updatedAt.toISOString(),
      };
    }

    if (expectedVersion !== undefined && expectedVersion !== existing.version) {
      throw new AppError(ErrorCode.CONFLICT, { details: { reason: 'SETTINGS_VERSION_MISMATCH' } });
    }

    const updated = await executor
      .update(organizationSettings)
      .set({
        body,
        version: sql`${organizationSettings.version} + 1`,
        updatedAt: now,
      })
      .where(
        and(
          eq(organizationSettings.adviserId, scope.adviserId),
          eq(organizationSettings.schoolYearId, scope.yearId),
          ...(expectedVersion !== undefined
            ? [eq(organizationSettings.version, expectedVersion)]
            : []),
        ),
      )
      .returning();

    if (updated.length === 0) {
      throw new AppError(ErrorCode.CONFLICT, { details: { reason: 'SETTINGS_VERSION_MISMATCH' } });
    }

    return {
      body: updated[0]!.body,
      version: updated[0]!.version,
      updatedAt: updated[0]!.updatedAt.toISOString(),
    };
  }

  async listOverrides(
    executor: Executor,
    scope: OwnerScope,
    station: OrganizationStation,
  ): Promise<OrganizationOverride[]> {
    const rows = await executor
      .select()
      .from(organizationOverrides)
      .where(
        and(
          eq(organizationOverrides.adviserId, scope.adviserId),
          eq(organizationOverrides.schoolYearId, scope.yearId),
          eq(organizationOverrides.station, station),
        ),
      );
    return rows.map((r) => {
      if (r.kind === 'STUDENT_STATUS') {
        return {
          kind: 'STUDENT_STATUS',
          station: r.station,
          studentId: r.studentId!,
          status: r.decision as 'PASS' | 'REPEAT' | 'LEAVE',
          reasonAr: r.reasonAr,
        };
      }
      if (r.kind === 'CELL') {
        return {
          kind: 'CELL',
          station: r.station,
          rowKey: r.rowKey!,
          field: r.field as 'headcount' | 'groupsNeeded',
          value: r.value!,
          reasonAr: r.reasonAr,
        };
      }
      return {
        kind: 'GROUP_REQUEST',
        station: r.station,
        rowKey: r.rowKey!,
        decision: r.decision as 'MODIFIED' | 'REJECTED',
        value: r.value,
        reasonAr: r.reasonAr,
      };
    });
  }

  async upsertOverride(executor: Executor, scope: OwnerScope, input: OrganizationOverride) {
    const studentId = input.kind === 'STUDENT_STATUS' ? input.studentId : null;
    const rowKey = input.kind === 'STUDENT_STATUS' ? null : input.rowKey;
    const field = input.kind === 'CELL' ? input.field : null;
    const value =
      input.kind === 'CELL'
        ? input.value
        : input.kind === 'GROUP_REQUEST'
          ? input.value
          : null;
    const decision =
      input.kind === 'STUDENT_STATUS'
        ? input.status
        : input.kind === 'GROUP_REQUEST'
          ? input.decision
          : null;

    await executor
      .insert(organizationOverrides)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        station: input.station,
        kind: input.kind,
        studentId,
        rowKey,
        field,
        value,
        decision,
        reasonAr: input.reasonAr,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          organizationOverrides.adviserId,
          organizationOverrides.schoolYearId,
          organizationOverrides.station,
          organizationOverrides.kind,
          organizationOverrides.studentId,
          organizationOverrides.rowKey,
        ],
        set: {
          field,
          value,
          decision,
          reasonAr: input.reasonAr,
          updatedAt: new Date(),
        },
      });
  }

  async deleteOverride(
    executor: Executor,
    scope: OwnerScope,
    params: {
      station: OrganizationStation;
      kind: 'STUDENT_STATUS' | 'CELL' | 'GROUP_REQUEST';
      studentId?: number;
      rowKey?: string;
    },
  ) {
    await executor
      .delete(organizationOverrides)
      .where(
        and(
          eq(organizationOverrides.adviserId, scope.adviserId),
          eq(organizationOverrides.schoolYearId, scope.yearId),
          eq(organizationOverrides.station, params.station),
          eq(organizationOverrides.kind, params.kind),
          params.studentId !== undefined
            ? eq(organizationOverrides.studentId, params.studentId)
            : isNull(organizationOverrides.studentId),
          params.rowKey !== undefined
            ? eq(organizationOverrides.rowKey, params.rowKey)
            : isNull(organizationOverrides.rowKey),
        ),
      );
  }

  async loadSnapshot(executor: Executor, scope: OwnerScope, station: OrganizationStation) {
    const [row] = await executor
      .select()
      .from(organizationSnapshots)
      .where(
        and(
          eq(organizationSnapshots.adviserId, scope.adviserId),
          eq(organizationSnapshots.schoolYearId, scope.yearId),
          eq(organizationSnapshots.station, station),
        ),
      );
    return row ?? null;
  }

  async saveSnapshot(
    executor: Executor,
    scope: OwnerScope,
    station: OrganizationStation,
    savedAt: Date,
    inputsVersion: Date | null,
    payload: OrganizationSnapshotPayload,
  ) {
    await executor
      .insert(organizationSnapshots)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        station,
        savedAt,
        inputsVersion,
        payload,
      })
      .onConflictDoUpdate({
        target: [
          organizationSnapshots.adviserId,
          organizationSnapshots.schoolYearId,
          organizationSnapshots.station,
        ],
        set: { savedAt, inputsVersion, payload },
      });

    await executor.insert(organizationSnapshotHistory).values({
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      station,
      savedAt,
      inputsVersion,
      payload,
    });
  }

  listSnapshotHistory(executor: Executor, scope: OwnerScope, station: OrganizationStation) {
    return executor
      .select()
      .from(organizationSnapshotHistory)
      .where(
        and(
          eq(organizationSnapshotHistory.adviserId, scope.adviserId),
          eq(organizationSnapshotHistory.schoolYearId, scope.yearId),
          eq(organizationSnapshotHistory.station, station),
        ),
      )
      .orderBy(desc(organizationSnapshotHistory.savedAt));
  }

  async inputsVersion(executor: Executor, scope: OwnerScope): Promise<Date | null> {
    const [g] = await executor
      .select({ v: max(grades.updatedAt) })
      .from(grades)
      .where(and(eq(grades.adviserId, scope.adviserId), eq(grades.schoolYearId, scope.yearId)));
    const [e] = await executor
      .select({ v: max(enrollments.updatedAt) })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(and(eq(students.adviserId, scope.adviserId), eq(enrollments.schoolYearId, scope.yearId)));
    const [s] = await executor
      .select({ v: max(organizationSettings.updatedAt) })
      .from(organizationSettings)
      .where(
        and(
          eq(organizationSettings.adviserId, scope.adviserId),
          eq(organizationSettings.schoolYearId, scope.yearId),
        ),
      );
    const [o] = await executor
      .select({ v: max(organizationOverrides.updatedAt) })
      .from(organizationOverrides)
      .where(
        and(
          eq(organizationOverrides.adviserId, scope.adviserId),
          eq(organizationOverrides.schoolYearId, scope.yearId),
        ),
      );
    const [r] = await executor
      .select({ v: max(analysisRules.updatedAt) })
      .from(analysisRules)
      .where(eq(analysisRules.analysis, AnalysisCode.EDUCATIONAL_ORGANIZATION));

    const dates = [g?.v, e?.v, s?.v, o?.v, r?.v].filter((d): d is Date => d instanceof Date);
    if (dates.length === 0) return null;
    return new Date(Math.max(...dates.map((d) => d.getTime())));
  }

  async findCreatedGroupsBySourceRef(
    executor: Executor,
    scope: OwnerScope,
    sourceRef: string,
  ): Promise<Record<string, number>> {
    const rows = await executor
      .select({ id: guidanceGroups.id, ruleKey: guidanceGroups.sourceRuleKey })
      .from(guidanceGroups)
      .where(
        and(
          eq(guidanceGroups.adviserId, scope.adviserId),
          eq(guidanceGroups.schoolYearId, scope.yearId),
          eq(guidanceGroups.sourceRef, sourceRef),
          isNotNull(guidanceGroups.sourceRuleKey),
          isNull(guidanceGroups.archivedAt),
        ),
      );
    const out: Record<string, number> = {};
    for (const r of rows) {
      if (r.ruleKey) out[r.ruleKey] = r.id;
    }
    return out;
  }

  async findEstablishmentMeta(executor: Executor, scope: OwnerScope) {
    const [u] = await executor
      .select({
        adviserNameAr: users.fullName,
        establishmentNameAr: establishments.name,
        wilayaAr: establishments.wilaya,
      })
      .from(users)
      .leftJoin(establishments, eq(establishments.id, users.establishmentId))
      .where(eq(users.id, scope.adviserId));

    const [yr] = await executor
      .select({ label: schoolYears.label, startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId));

    const startYear = yr?.startsOn ? parseInt(yr.startsOn.slice(0, 4), 10) : 2026;
    const nextSchoolYearLabel = `${startYear + 1}/${startYear + 2}`;

    return {
      wilayaAr: u?.wilayaAr ?? '',
      establishmentNameAr: u?.establishmentNameAr ?? '',
      adviserNameAr: u?.adviserNameAr ?? '',
      nextSchoolYearLabel,
    };
  }

  async findHandledActionLinks(
    executor: Executor,
    scope: OwnerScope,
    pairs: Array<{ studentId: number; diagnosisId: number }>,
  ): Promise<Record<string, HandledActionLink>> {
    const out: Record<string, HandledActionLink> = {};
    if (pairs.length === 0) return out;
    const studentIds = [...new Set(pairs.map((p) => p.studentId))];
    const diagnosisIds = [...new Set(pairs.map((p) => p.diagnosisId))];
    const pairSet = new Set(pairs.map((p) => `${p.studentId}:${p.diagnosisId}`));

    const [ivRows, fuRows] = await Promise.all([
      executor
        .select({
          id: interviews.id,
          studentId: interviews.studentId,
          diagnosisSnapshot: interviews.diagnosisSnapshot,
        })
        .from(interviews)
        .where(
          and(
            eq(interviews.adviserId, scope.adviserId),
            eq(interviews.schoolYearId, scope.yearId),
            eq(interviews.kind, 'INDIVIDUAL'),
            inArray(interviews.studentId, studentIds),
            isNull(interviews.archivedAt),
          ),
        ),
      executor
        .select({
          id: followUps.id,
          studentId: followUps.studentId,
          diagnosisId: followUps.diagnosisId,
        })
        .from(followUps)
        .where(
          and(
            eq(followUps.adviserId, scope.adviserId),
            eq(followUps.schoolYearId, scope.yearId),
            inArray(followUps.studentId, studentIds),
            inArray(followUps.diagnosisId, diagnosisIds),
          ),
        ),
    ]);

    for (const iv of ivRows) {
      if (!iv.studentId || !iv.diagnosisSnapshot) continue;
      const k = `${iv.studentId}:${iv.diagnosisSnapshot.id}`;
      if (!pairSet.has(k)) continue;
      (out[k] ??= {}).interviewId ??= iv.id;
    }
    for (const fu of fuRows) {
      const k = `${fu.studentId}:${fu.diagnosisId}`;
      if (!pairSet.has(k)) continue;
      (out[k] ??= {}).followUpId ??= fu.id;
    }
    return out;
  }

  async setGroupDiagnosis(
    executor: Executor,
    scope: OwnerScope,
    groupId: number,
    diagnosisId: number,
  ): Promise<void> {
    await executor
      .update(guidanceGroups)
      .set({ diagnosisId })
      .where(and(eq(guidanceGroups.id, groupId), eq(guidanceGroups.adviserId, scope.adviserId)));
  }

  async findOpenFollowUpForDiagnosis(
    executor: Executor,
    scope: OwnerScope,
    studentId: number,
    diagnosisId: number,
  ): Promise<number | null> {
    const [row] = await executor
      .select({ id: followUps.id })
      .from(followUps)
      .where(
        and(
          eq(followUps.adviserId, scope.adviserId),
          eq(followUps.schoolYearId, scope.yearId),
          eq(followUps.studentId, studentId),
          eq(followUps.diagnosisId, diagnosisId),
          eq(followUps.status, 'OPEN'),
        ),
      )
      .limit(1);
    return row?.id ?? null;
  }
}
