import { Inject, Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  ORIENTATION_LEVELS,
  type HandledState,
  type ProgressiveCurriculumItem,
  type ProgressiveDraftStatus,
  type ProgressiveNoteView,
  type ProgressiveOption,
  type ProgressiveOrientationInput,
  type ProgressiveOrientationResult,
  type ProgressiveProfile,
  type ProgressiveStation,
  type ProgressiveWishChange,
  type SchoolType,
} from '@oriachad/shared';
import { and, asc, desc, eq, inArray, max, sql } from 'drizzle-orm';
import type { OwnerScope } from '../../access/scope';
import type { Database, Executor } from '../../db/client';
import { DB } from '../../db/db.module';
import {
  analysisRules,
  classes,
  curriculum,
  desireChanges,
  desires,
  enrollments,
  grades,
  guidanceGroups,
  levels,
  orientationOptions,
  progressiveOrientationDrafts,
  progressiveOrientationHistory,
  progressiveOrientationNotes,
  schoolYears,
  streamProfiles,
  streamProfileSubjects,
  streams,
  students,
  termAverages,
  users,
} from '../../db/schema/index';

export interface ProgressiveRawStudentRow {
  id: number;
  nameAr: string;
  birthDate: string;
  classId: number;
  classCode: string;
  levelCode: string;
  sourceStreamCode: string | null;
  repeatCount: number;
}

const STATION_TERMS: Record<ProgressiveStation, string[]> = { T1: ['T1'], T1T2: ['T1', 'T2'] };

export interface ProgressiveDraftRow {
  id: number;
  status: ProgressiveDraftStatus;
  version: number;
  inputsVersion: Date;
  generatedAt: Date;
  finalizedAt: Date | null;
  inputs: ProgressiveOrientationInput;
  result: ProgressiveOrientationResult;
}

export interface ProgressiveHistoryRow {
  id: number;
  version: number;
  generatedAt: Date;
  finalizedAt: Date;
  inputs: ProgressiveOrientationInput;
  result: ProgressiveOrientationResult;
  notes: ProgressiveNoteView[];
  handled: Record<string, HandledState>;
}

@Injectable()
export class ProgressiveRepository {
  constructor(@Inject(DB) readonly db: Database) {}

  get executor(): Executor {
    return this.db;
  }

  async findDraft(
    executor: Executor,
    scope: OwnerScope,
    station: ProgressiveStation,
  ): Promise<ProgressiveDraftRow | null> {
    const [row] = await executor
      .select({
        id: progressiveOrientationDrafts.id,
        status: progressiveOrientationDrafts.status,
        version: progressiveOrientationDrafts.version,
        inputsVersion: progressiveOrientationDrafts.inputsVersion,
        generatedAt: progressiveOrientationDrafts.generatedAt,
        finalizedAt: progressiveOrientationDrafts.finalizedAt,
        inputs: progressiveOrientationDrafts.inputs,
        result: progressiveOrientationDrafts.result,
      })
      .from(progressiveOrientationDrafts)
      .where(
        and(
          eq(progressiveOrientationDrafts.adviserId, scope.adviserId),
          eq(progressiveOrientationDrafts.schoolYearId, scope.yearId),
          eq(progressiveOrientationDrafts.station, station),
        ),
      );
    return row ?? null;
  }

  async insertDraft(
    executor: Executor,
    scope: OwnerScope,
    station: ProgressiveStation,
    values: {
      status: ProgressiveDraftStatus;
      inputsVersion: Date;
      generatedAt: Date;
      finalizedAt: Date | null;
      inputs: ProgressiveOrientationInput;
      result: ProgressiveOrientationResult;
    },
  ): Promise<ProgressiveDraftRow | null> {
    const [row] = await executor
      .insert(progressiveOrientationDrafts)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, station, ...values })
      .onConflictDoNothing({
        target: [
          progressiveOrientationDrafts.adviserId,
          progressiveOrientationDrafts.schoolYearId,
          progressiveOrientationDrafts.station,
        ],
      })
      .returning();
    return row ?? null;
  }

  async updateDraftIfVersion(
    executor: Executor,
    scope: OwnerScope,
    draftId: number,
    expectedVersion: number,
    patch: Partial<{
      status: ProgressiveDraftStatus;
      inputsVersion: Date;
      generatedAt: Date;
      finalizedAt: Date | null;
      inputs: ProgressiveOrientationInput;
      result: ProgressiveOrientationResult;
    }>,
  ): Promise<{ version: number } | null> {
    const [row] = await executor
      .update(progressiveOrientationDrafts)
      .set({
        ...patch,
        version: sql`${progressiveOrientationDrafts.version} + 1`,
      })
      .where(
        and(
          eq(progressiveOrientationDrafts.id, draftId),
          eq(progressiveOrientationDrafts.adviserId, scope.adviserId),
          eq(progressiveOrientationDrafts.schoolYearId, scope.yearId),
          eq(progressiveOrientationDrafts.version, expectedVersion),
        ),
      )
      .returning();
    return row ? { version: row.version } : null;
  }

  async listNotes(executor: Executor, draftId: number): Promise<ProgressiveNoteView[]> {
    const rows = await executor
      .select({
        studentId: progressiveOrientationNotes.studentId,
        noteAr: progressiveOrientationNotes.noteAr,
        updatedAt: progressiveOrientationNotes.updatedAt,
      })
      .from(progressiveOrientationNotes)
      .where(eq(progressiveOrientationNotes.draftId, draftId))
      .orderBy(asc(progressiveOrientationNotes.studentId));
    return rows.map((r) => ({
      studentId: r.studentId,
      noteAr: r.noteAr,
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  async upsertNote(
    executor: Executor,
    draftId: number,
    studentId: number,
    noteAr: string,
  ): Promise<void> {
    if (noteAr.length === 0) {
      await executor
        .delete(progressiveOrientationNotes)
        .where(
          and(
            eq(progressiveOrientationNotes.draftId, draftId),
            eq(progressiveOrientationNotes.studentId, studentId),
          ),
        );
      return;
    }

    await executor
      .insert(progressiveOrientationNotes)
      .values({ draftId, studentId, noteAr, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [progressiveOrientationNotes.draftId, progressiveOrientationNotes.studentId],
        set: { noteAr, updatedAt: new Date() },
      });
  }

  async insertHistory(
    executor: Executor,
    scope: OwnerScope,
    station: ProgressiveStation,
    values: {
      draftId: number;
      version: number;
      generatedAt: Date;
      finalizedAt: Date;
      inputs: ProgressiveOrientationInput;
      result: ProgressiveOrientationResult;
      notes: ProgressiveNoteView[];
      handled: Record<string, HandledState>;
    },
  ): Promise<void> {
    await executor.insert(progressiveOrientationHistory).values({
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      station,
      ...values,
    });
  }

  async findLatestHistory(
    executor: Executor,
    scope: OwnerScope,
    station: ProgressiveStation,
  ): Promise<ProgressiveHistoryRow | null> {
    const [row] = await executor
      .select({
        id: progressiveOrientationHistory.id,
        version: progressiveOrientationHistory.version,
        generatedAt: progressiveOrientationHistory.generatedAt,
        finalizedAt: progressiveOrientationHistory.finalizedAt,
        inputs: progressiveOrientationHistory.inputs,
        result: progressiveOrientationHistory.result,
        notes: progressiveOrientationHistory.notes,
        handled: progressiveOrientationHistory.handled,
      })
      .from(progressiveOrientationHistory)
      .where(
        and(
          eq(progressiveOrientationHistory.adviserId, scope.adviserId),
          eq(progressiveOrientationHistory.schoolYearId, scope.yearId),
          eq(progressiveOrientationHistory.station, station),
        ),
      )
      .orderBy(
        desc(progressiveOrientationHistory.finalizedAt),
        desc(progressiveOrientationHistory.id),
      )
      .limit(1);
    return row ?? null;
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

  async findSchoolType(executor: Executor, adviserId: number): Promise<SchoolType | null> {
    const [row] = await executor
      .select({ schoolType: users.schoolType })
      .from(users)
      .where(eq(users.id, adviserId));
    return row?.schoolType ?? null;
  }

  async findSchoolYearStartYear(executor: Executor, yearId: number): Promise<number | null> {
    const [row] = await executor
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, yearId));
    return row ? Number(String(row.startsOn).slice(0, 4)) : null;
  }

  listOrientationStudents(executor: Executor, scope: OwnerScope): Promise<ProgressiveRawStudentRow[]> {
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

  listMarks(executor: Executor, scope: OwnerScope, studentIds: number[], station: ProgressiveStation) {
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
    station: ProgressiveStation,
  ): Promise<Array<{ studentId: number; term: string; value: number; source: string }>> {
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

  listDesires(executor: Executor, scope: OwnerScope, studentIds: number[]) {
    if (studentIds.length === 0) return Promise.resolve([]);
    return executor
      .select({
        studentId: desires.studentId,
        rank: desires.rank,
        optionId: desires.optionId,
      })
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

  async listDesireChanges(executor: Executor, scope: OwnerScope): Promise<ProgressiveWishChange[]> {
    const rows = await executor
      .select({
        id: desireChanges.id,
        studentId: desireChanges.studentId,
        changedAt: desireChanges.changedAt,
        source: desireChanges.source,
        before: desireChanges.before,
        after: desireChanges.after,
        reasonAr: desireChanges.reasonAr,
      })
      .from(desireChanges)
      .where(
        and(
          eq(desireChanges.adviserId, scope.adviserId),
          eq(desireChanges.schoolYearId, scope.yearId),
        ),
      )
      .orderBy(asc(desireChanges.changedAt), asc(desireChanges.id));
    return rows.map((r) => ({
      ...r,
      changedAt: r.changedAt.toISOString(),
    }));
  }

  listOptions(executor: Executor): Promise<ProgressiveOption[]> {
    return executor
      .select({
        id: orientationOptions.id,
        levelCode: orientationOptions.levelCode,
        sourceStreamCode: orientationOptions.sourceStreamCode,
        type: orientationOptions.type,
        nameAr: orientationOptions.nameAr,
        orderIndex: orientationOptions.orderIndex,
      })
      .from(orientationOptions)
      .orderBy(
        asc(orientationOptions.levelCode),
        asc(orientationOptions.sourceStreamCode),
        asc(orientationOptions.orderIndex),
      );
  }

  async listProfiles(executor: Executor): Promise<ProgressiveProfile[]> {
    const [profiles, subjects] = await Promise.all([
      executor.select().from(streamProfiles),
      executor.select().from(streamProfileSubjects),
    ]);
    const byOption = new Map<
      number,
      Array<{ subjectCode: string; coefficient: number; threshold: number | null }>
    >();
    for (const s of subjects) {
      const list = byOption.get(s.optionId) ?? [];
      list.push({
        subjectCode: s.subjectCode,
        coefficient: s.coefficient,
        threshold: s.threshold !== null ? Number(s.threshold) : null,
      });
      byOption.set(s.optionId, list);
    }
    return profiles.map((p) => ({
      optionId: p.optionId,
      defaultThreshold: Number(p.defaultThreshold),
      subjects: byOption.get(p.optionId) ?? [],
    }));
  }

  async curriculumByLevelAndStream(
    executor: Executor,
  ): Promise<Record<string, ProgressiveCurriculumItem[]>> {
    const rows = await executor
      .select({
        levelCode: levels.code,
        streamCode: streams.code,
        subjectCode: curriculum.subjectCode,
        coefficient: curriculum.coefficient,
      })
      .from(curriculum)
      .innerJoin(levels, eq(levels.id, curriculum.levelId))
      .leftJoin(streams, eq(streams.id, curriculum.streamId));
    const out: Record<string, ProgressiveCurriculumItem[]> = {};
    for (const r of rows) {
      const k = `${r.levelCode}|${r.streamCode ?? ''}`;
      (out[k] ??= []).push({ code: r.subjectCode, coefficient: r.coefficient });
    }
    return out;
  }

  async inputsChangedAt(
    executor: Executor,
    scope: OwnerScope,
    station: ProgressiveStation,
  ): Promise<Date | null> {
    const [g, a, d, dc, p, r] = await Promise.all([
      executor
        .select({ t: max(grades.updatedAt) })
        .from(grades)
        .where(
          and(
            eq(grades.adviserId, scope.adviserId),
            eq(grades.schoolYearId, scope.yearId),
            inArray(grades.term, STATION_TERMS[station]),
          ),
        ),
      executor
        .select({ t: max(termAverages.updatedAt) })
        .from(termAverages)
        .where(
          and(
            eq(termAverages.adviserId, scope.adviserId),
            eq(termAverages.schoolYearId, scope.yearId),
            inArray(termAverages.term, STATION_TERMS[station]),
          ),
        ),
      executor
        .select({ t: max(desires.updatedAt) })
        .from(desires)
        .where(and(eq(desires.adviserId, scope.adviserId), eq(desires.schoolYearId, scope.yearId))),
      executor
        .select({ t: max(desireChanges.changedAt) })
        .from(desireChanges)
        .where(
          and(
            eq(desireChanges.adviserId, scope.adviserId),
            eq(desireChanges.schoolYearId, scope.yearId),
          ),
        ),
      executor.select({ t: max(streamProfiles.updatedAt) }).from(streamProfiles),
      executor
        .select({ t: max(analysisRules.updatedAt) })
        .from(analysisRules)
        .where(eq(analysisRules.analysis, AnalysisCode.PROGRESSIVE_ORIENTATION)),
    ]);
    const dates = [g[0]?.t, a[0]?.t, d[0]?.t, dc[0]?.t, p[0]?.t, r[0]?.t].filter(
      (x): x is Date => x instanceof Date,
    );
    return dates.length > 0 ? new Date(Math.max(...dates.map((x) => x.getTime()))) : null;
  }
}
