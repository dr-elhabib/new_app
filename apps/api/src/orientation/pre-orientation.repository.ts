import { Inject, Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  type HandledActionLink,
  ORIENTATION_LEVELS,
  type OrientationDraftStatus,
  type OrientationOverridePhase,
  type OrientationStation,
  type PreOrientationInput,
  type PreOrientationResult,
  type SchoolType,
  type StoredTermAverageSource,
} from '@oriachad/shared';
import { and, asc, desc, eq, inArray, isNull, max, notInArray } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  adviserSpecialties,
  analysisRules,
  classes,
  curriculum,
  desires,
  enrollments,
  grades,
  guidanceGroups,
  interviews,
  levels,
  orientationDraftHistory,
  orientationDrafts,
  orientationOptions,
  orientationOverrides,
  orientationSettings,
  schoolYears,
  streamProfiles,
  streamProfileSubjects,
  streams,
  students,
  termAverages,
  users,
} from '../db/schema/index';

export interface OrientationStudentRow {
  id: number;
  nameAr: string;
  birthDate: string;
  classId: number;
  classCode: string;
  levelCode: string;
  sourceStreamCode: string | null;
  repeatCount: number;
}

export interface OrientationOptionRow {
  id: number;
  levelCode: string;
  sourceStreamCode: string | null;
  type: 'STREAM' | 'VOCATIONAL_EDUCATION' | 'VOCATIONAL_TRAINING';
  targetSpecialtyId: number | null;
  nameAr: string;
  orderIndex: number;
}

export interface SettingsRow {
  body: Record<string, unknown>;
  version: number;
  updatedAt: Date;
}

export interface DraftRow {
  id: number;
  station: OrientationStation;
  status: OrientationDraftStatus;
  version: number;
  inputsVersion: Date;
  generatedAt: Date;
  finalizedAt: Date | null;
  inputs: PreOrientationInput;
  result: PreOrientationResult;
}

export interface OverrideRow {
  id: number;
  studentId: number;
  phase: OrientationOverridePhase;
  optionId: number | null;
  reasonAr: string;
  updatedAt: Date;
}

export interface HistoryRow {
  id: number;
  version: number;
  generatedAt: Date;
  finalizedAt: Date;
  inputs: PreOrientationInput;
  result: PreOrientationResult;
}

export interface DraftWrite {
  status: OrientationDraftStatus;
  inputsVersion: Date;
  generatedAt: Date;
  finalizedAt: Date | null;
  inputs: PreOrientationInput;
  result: PreOrientationResult;
}

const draftColumns = {
  id: orientationDrafts.id,
  station: orientationDrafts.station,
  status: orientationDrafts.status,
  version: orientationDrafts.version,
  inputsVersion: orientationDrafts.inputsVersion,
  generatedAt: orientationDrafts.generatedAt,
  finalizedAt: orientationDrafts.finalizedAt,
  inputs: orientationDrafts.inputs,
  result: orientationDrafts.result,
};

const overrideColumns = {
  id: orientationOverrides.id,
  studentId: orientationOverrides.studentId,
  phase: orientationOverrides.phase,
  optionId: orientationOverrides.optionId,
  reasonAr: orientationOverrides.reasonAr,
  updatedAt: orientationOverrides.updatedAt,
};

function toSettingsRow(row: typeof orientationSettings.$inferSelect): SettingsRow {
  return { body: row.body, version: row.version, updatedAt: row.updatedAt };
}

function toDraftRow(row: typeof orientationDrafts.$inferSelect): DraftRow {
  return {
    id: row.id,
    station: row.station,
    status: row.status,
    version: row.version,
    inputsVersion: row.inputsVersion,
    generatedAt: row.generatedAt,
    finalizedAt: row.finalizedAt,
    inputs: row.inputs,
    result: row.result,
  };
}

const STATION_TERMS: Record<OrientationStation, string[]> = { T1: ['T1'], T1T2: ['T1', 'T2'] };

/** Everything the pre-orientation workspace reads and writes, scoped to one adviser-year. */
@Injectable()
export class PreOrientationRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findSchoolType(executor: Executor, adviserId: number): Promise<SchoolType | null> {
    const [row] = await executor.select({ schoolType: users.schoolType }).from(users).where(eq(users.id, adviserId));
    return row?.schoolType ?? null;
  }

  /** The calendar year the school year starts in (its age reference is 31 December of it). */
  async findSchoolYearStartYear(executor: Executor, yearId: number): Promise<number | null> {
    const [row] = await executor.select({ startsOn: schoolYears.startsOn }).from(schoolYears).where(eq(schoolYears.id, yearId));
    return row ? Number(String(row.startsOn).slice(0, 4)) : null;
  }

  /** Active students of this year enrolled in a 4AM or 1AS class, ordered by id. */
  listOrientationStudents(executor: Executor, scope: OwnerScope): Promise<OrientationStudentRow[]> {
    return executor
      .select({
        id: students.id,
        nameAr: students.fullName,
        birthDate: students.birthDate,
        classId: classes.id,
        classCode: classes.code,
        levelCode: levels.code,
        sourceStreamCode: streams.code,
        repeatCount: enrollments.repeatCount,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(classes.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
          inArray(levels.code, [...ORIENTATION_LEVELS]),
        ),
      )
      .orderBy(asc(students.id));
  }

  listMarks(executor: Executor, scope: OwnerScope, studentIds: number[], station: OrientationStation) {
    if (studentIds.length === 0) return Promise.resolve([]);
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
          inArray(grades.studentId, studentIds),
          inArray(grades.term, STATION_TERMS[station]),
        ),
      );
  }

  async listTermAverages(
    executor: Executor,
    scope: OwnerScope,
    studentIds: number[],
    station: OrientationStation,
  ): Promise<Array<{ studentId: number; term: string; value: number; source: StoredTermAverageSource }>> {
    if (studentIds.length === 0) return [];
    const rows = await executor
      .select({
        studentId: termAverages.studentId,
        term: termAverages.term,
        value: termAverages.value,
        source: termAverages.source,
      })
      .from(termAverages)
      .where(
        and(
          eq(termAverages.adviserId, scope.adviserId),
          eq(termAverages.schoolYearId, scope.yearId),
          inArray(termAverages.studentId, studentIds),
          inArray(termAverages.term, STATION_TERMS[station]),
        ),
      );
    return rows.map((r) => ({ ...r, value: Number(r.value) }));
  }

  /** The national curriculum of the oriented levels (not tenant data), keyed `${levelCode}|${streamCode ?? ''}`. */
  async curriculumByLevelAndStream(executor: Executor): Promise<PreOrientationInput['curriculum']> {
    const rows = await executor
      .select({
        levelCode: levels.code,
        streamCode: streams.code,
        code: curriculum.subjectCode,
        coefficient: curriculum.coefficient,
      })
      .from(curriculum)
      .innerJoin(levels, eq(levels.id, curriculum.levelId))
      .leftJoin(streams, eq(streams.id, curriculum.streamId))
      .where(inArray(levels.code, [...ORIENTATION_LEVELS]));
    const out: PreOrientationInput['curriculum'] = {};
    for (const r of rows) {
      (out[`${r.levelCode}|${r.streamCode ?? ''}`] ??= []).push({ code: r.code, coefficient: Number(r.coefficient) });
    }
    return out;
  }

  /** The national option catalogue of the oriented levels (not tenant data). */
  listOptions(executor: Executor): Promise<OrientationOptionRow[]> {
    return executor
      .select({
        id: orientationOptions.id,
        levelCode: orientationOptions.levelCode,
        sourceStreamCode: orientationOptions.sourceStreamCode,
        type: orientationOptions.type,
        targetSpecialtyId: orientationOptions.targetSpecialtyId,
        nameAr: orientationOptions.nameAr,
        orderIndex: orientationOptions.orderIndex,
      })
      .from(orientationOptions)
      .where(inArray(orientationOptions.levelCode, [...ORIENTATION_LEVELS]))
      .orderBy(asc(orientationOptions.orderIndex), asc(orientationOptions.id));
  }

  /** Stream profiles with their subjects (national, admin-managed). */
  async listProfiles(executor: Executor): Promise<PreOrientationInput['profiles']> {
    const [profiles, subjects] = await Promise.all([
      executor
        .select({ optionId: streamProfiles.optionId, defaultThreshold: streamProfiles.defaultThreshold })
        .from(streamProfiles)
        .orderBy(asc(streamProfiles.optionId)),
      executor
        .select({
          optionId: streamProfileSubjects.optionId,
          subjectCode: streamProfileSubjects.subjectCode,
          coefficient: streamProfileSubjects.coefficient,
        })
        .from(streamProfileSubjects)
        .orderBy(asc(streamProfileSubjects.optionId), asc(streamProfileSubjects.subjectCode)),
    ]);
    const subjectsBy = new Map<number, Array<{ subjectCode: string; coefficient: number }>>();
    for (const s of subjects) {
      const list = subjectsBy.get(s.optionId) ?? [];
      list.push({ subjectCode: s.subjectCode, coefficient: s.coefficient });
      subjectsBy.set(s.optionId, list);
    }
    return profiles.map((p) => ({
      optionId: p.optionId,
      defaultThreshold: Number(p.defaultThreshold),
      subjects: subjectsBy.get(p.optionId) ?? [],
    }));
  }

  async listOfferedSpecialtyIds(executor: Executor, adviserId: number): Promise<Set<number>> {
    const rows = await executor
      .select({ specialtyId: adviserSpecialties.specialtyId })
      .from(adviserSpecialties)
      .where(eq(adviserSpecialties.adviserId, adviserId));
    return new Set(rows.map((r) => r.specialtyId));
  }

  listDesires(executor: Executor, scope: OwnerScope, studentIds: number[]) {
    if (studentIds.length === 0) return Promise.resolve([]);
    return executor
      .select({ studentId: desires.studentId, rank: desires.rank, optionId: desires.optionId })
      .from(desires)
      .where(
        and(
          eq(desires.adviserId, scope.adviserId),
          eq(desires.schoolYearId, scope.yearId),
          inArray(desires.studentId, studentIds),
        ),
      )
      .orderBy(asc(desires.studentId), asc(desires.rank));
  }

  /** When any input of a station last changed: marks, averages, wishes, settings, profiles, or rules. */
  async inputsChangedAt(executor: Executor, scope: OwnerScope, station: OrientationStation): Promise<Date | null> {
    const terms = STATION_TERMS[station];
    const [[g], [a], [d], [s], [p], [r]] = await Promise.all([
      executor
        .select({ at: max(grades.updatedAt) })
        .from(grades)
        .where(and(eq(grades.adviserId, scope.adviserId), eq(grades.schoolYearId, scope.yearId), inArray(grades.term, terms))),
      executor
        .select({ at: max(termAverages.updatedAt) })
        .from(termAverages)
        .where(
          and(
            eq(termAverages.adviserId, scope.adviserId),
            eq(termAverages.schoolYearId, scope.yearId),
            inArray(termAverages.term, terms),
          ),
        ),
      executor
        .select({ at: max(desires.updatedAt) })
        .from(desires)
        .where(and(eq(desires.adviserId, scope.adviserId), eq(desires.schoolYearId, scope.yearId))),
      executor
        .select({ at: max(orientationSettings.updatedAt) })
        .from(orientationSettings)
        .where(and(eq(orientationSettings.adviserId, scope.adviserId), eq(orientationSettings.schoolYearId, scope.yearId))),
      executor.select({ at: max(streamProfiles.updatedAt) }).from(streamProfiles),
      executor
        .select({ at: max(analysisRules.updatedAt) })
        .from(analysisRules)
        .where(eq(analysisRules.analysis, AnalysisCode.STREAM_FIT)),
    ]);
    const dates = [g?.at, a?.at, d?.at, s?.at, p?.at, r?.at].filter((x): x is Date => x instanceof Date);
    return dates.length ? new Date(Math.max(...dates.map((x) => x.getTime()))) : null;
  }

  async findSettings(executor: Executor, scope: OwnerScope): Promise<SettingsRow | null> {
    const [row] = await executor
      .select({ body: orientationSettings.body, version: orientationSettings.version, updatedAt: orientationSettings.updatedAt })
      .from(orientationSettings)
      .where(and(eq(orientationSettings.adviserId, scope.adviserId), eq(orientationSettings.schoolYearId, scope.yearId)));
    return row ?? null;
  }

  /** First save of the year's settings; null when another request created them first. */
  async insertSettings(executor: Executor, scope: OwnerScope, body: Record<string, unknown>): Promise<SettingsRow | null> {
    const [row] = await executor
      .insert(orientationSettings)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, body, version: 1, updatedAt: new Date() })
      .onConflictDoNothing()
      .returning();
    return row ? toSettingsRow(row) : null;
  }

  /** Replaces the settings only when they still carry `expectedVersion`; null on a stale version. */
  async updateSettingsIfVersion(
    executor: Executor,
    scope: OwnerScope,
    body: Record<string, unknown>,
    expectedVersion: number,
  ): Promise<SettingsRow | null> {
    const [row] = await executor
      .update(orientationSettings)
      .set({ body, version: expectedVersion + 1, updatedAt: new Date() })
      .where(
        and(
          eq(orientationSettings.adviserId, scope.adviserId),
          eq(orientationSettings.schoolYearId, scope.yearId),
          eq(orientationSettings.version, expectedVersion),
        ),
      )
      .returning();
    return row ? toSettingsRow(row) : null;
  }

  async findDraft(executor: Executor, scope: OwnerScope, station: OrientationStation): Promise<DraftRow | null> {
    const [row] = await executor
      .select(draftColumns)
      .from(orientationDrafts)
      .where(
        and(
          eq(orientationDrafts.adviserId, scope.adviserId),
          eq(orientationDrafts.schoolYearId, scope.yearId),
          eq(orientationDrafts.station, station),
        ),
      );
    return row ?? null;
  }

  /** First draft of a station; null when a concurrent generate created it first. */
  async insertDraft(executor: Executor, scope: OwnerScope, station: OrientationStation, values: DraftWrite): Promise<DraftRow | null> {
    const [row] = await executor
      .insert(orientationDrafts)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, station, version: 1, ...values })
      .onConflictDoNothing()
      .returning();
    return row ? toDraftRow(row) : null;
  }

  /** Writes the draft and bumps its version only when it still carries `expectedVersion`; null otherwise. */
  async updateDraftIfVersion(
    executor: Executor,
    scope: OwnerScope,
    draftId: number,
    expectedVersion: number,
    values: Partial<DraftWrite>,
  ): Promise<DraftRow | null> {
    const [row] = await executor
      .update(orientationDrafts)
      .set({ ...values, version: expectedVersion + 1 })
      .where(
        and(
          eq(orientationDrafts.id, draftId),
          eq(orientationDrafts.adviserId, scope.adviserId),
          eq(orientationDrafts.schoolYearId, scope.yearId),
          eq(orientationDrafts.version, expectedVersion),
        ),
      )
      .returning();
    return row ? toDraftRow(row) : null;
  }

  /** Overrides of a draft the caller already loaded through its owner scope. */
  listOverrides(executor: Executor, draftId: number): Promise<OverrideRow[]> {
    return executor
      .select(overrideColumns)
      .from(orientationOverrides)
      .where(eq(orientationOverrides.draftId, draftId))
      .orderBy(asc(orientationOverrides.studentId), asc(orientationOverrides.phase));
  }

  async upsertOverride(
    executor: Executor,
    draftId: number,
    values: { studentId: number; phase: OrientationOverridePhase; optionId: number | null; reasonAr: string },
  ): Promise<void> {
    const now = new Date();
    await executor
      .insert(orientationOverrides)
      .values({ draftId, ...values, updatedAt: now })
      .onConflictDoUpdate({
        target: [orientationOverrides.draftId, orientationOverrides.studentId, orientationOverrides.phase],
        set: { optionId: values.optionId, reasonAr: values.reasonAr, updatedAt: now },
      });
  }

  /** An override together with its draft, only when the draft belongs to the caller's adviser-year. */
  async findOwnedOverride(
    executor: Executor,
    scope: OwnerScope,
    overrideId: number,
  ): Promise<{ overrideId: number; draft: DraftRow } | null> {
    const [row] = await executor
      .select({ overrideId: orientationOverrides.id, draft: draftColumns })
      .from(orientationOverrides)
      .innerJoin(orientationDrafts, eq(orientationDrafts.id, orientationOverrides.draftId))
      .where(
        and(
          eq(orientationOverrides.id, overrideId),
          eq(orientationDrafts.adviserId, scope.adviserId),
          eq(orientationDrafts.schoolYearId, scope.yearId),
        ),
      );
    return row ?? null;
  }

  async deleteOverride(executor: Executor, draftId: number, overrideId: number): Promise<void> {
    await executor
      .delete(orientationOverrides)
      .where(and(eq(orientationOverrides.id, overrideId), eq(orientationOverrides.draftId, draftId)));
  }

  /** Drops the overrides of students who left the station's population (left, moved class, …). */
  async deleteOverridesOutside(executor: Executor, draftId: number, studentIds: number[]): Promise<void> {
    await executor
      .delete(orientationOverrides)
      .where(
        studentIds.length === 0
          ? eq(orientationOverrides.draftId, draftId)
          : and(eq(orientationOverrides.draftId, draftId), notInArray(orientationOverrides.studentId, studentIds)),
      );
  }

  async insertHistory(
    executor: Executor,
    scope: OwnerScope,
    station: OrientationStation,
    values: {
      draftId: number;
      version: number;
      generatedAt: Date;
      finalizedAt: Date;
      inputs: PreOrientationInput;
      result: PreOrientationResult;
    },
  ): Promise<void> {
    await executor
      .insert(orientationDraftHistory)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, station, ...values });
  }

  /** The station's latest finalized result: every consumer reads it, not the draft row. */
  async findLatestHistory(executor: Executor, scope: OwnerScope, station: OrientationStation): Promise<HistoryRow | null> {
    const [row] = await executor
      .select({
        id: orientationDraftHistory.id,
        version: orientationDraftHistory.version,
        generatedAt: orientationDraftHistory.generatedAt,
        finalizedAt: orientationDraftHistory.finalizedAt,
        inputs: orientationDraftHistory.inputs,
        result: orientationDraftHistory.result,
      })
      .from(orientationDraftHistory)
      .where(
        and(
          eq(orientationDraftHistory.adviserId, scope.adviserId),
          eq(orientationDraftHistory.schoolYearId, scope.yearId),
          eq(orientationDraftHistory.station, station),
        ),
      )
      .orderBy(desc(orientationDraftHistory.finalizedAt), desc(orientationDraftHistory.id))
      .limit(1);
    return row ?? null;
  }

  /** Links an adviser's group to the diagnosis of the rule that proposed it. */
  async setGroupDiagnosis(executor: Executor, scope: OwnerScope, groupId: number, diagnosisId: number): Promise<void> {
    await executor
      .update(guidanceGroups)
      .set({ diagnosisId })
      .where(and(eq(guidanceGroups.id, groupId), eq(guidanceGroups.adviserId, scope.adviserId)));
  }

  async findHandledActionLinks(
    executor: Executor,
    scope: OwnerScope,
    pairs: Array<{ studentId: number; diagnosisId: number }>,
  ): Promise<Record<string, HandledActionLink>> {
    const out: Record<string, HandledActionLink> = {};
    if (pairs.length === 0) return out;
    const studentIds = [...new Set(pairs.map((p) => p.studentId))];
    const allowedKeys = new Set(pairs.map((p) => `${p.studentId}:${p.diagnosisId}`));

    const indivRows = await executor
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
      )
      .orderBy(desc(interviews.createdAt), desc(interviews.id));

    for (const r of indivRows) {
      if (!r.studentId || !r.diagnosisSnapshot) continue;
      const key = `${r.studentId}:${r.diagnosisSnapshot.id}`;
      if (!allowedKeys.has(key)) continue;
      if (out[key]?.interviewId === undefined) {
        out[key] = { ...out[key], interviewId: r.id };
      }
    }
    return out;
  }
}
