import { Inject, Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  type HandledActionLink,
  type StoredTermAverageSource,
  type TermAnalysisInput,
  type TermKey,
} from '@oriachad/shared';
import { and, desc, eq, inArray, isNull, lt, max, type SQL } from 'drizzle-orm';
import type { OwnerScope } from '../../access/scope';
import type { Database, Executor } from '../../db/client';
import { DB } from '../../db/db.module';
import {
  analysisRules,
  classes,
  curriculum,
  enrollments,
  followUps,
  grades,
  guidanceGroups,
  interviews,
  levels,
  professorAssignments,
  professors,
  schoolYears,
  streams,
  students,
  termAnalysisSnapshotHistory,
  termAnalysisSnapshots,
  type TermAnalysisSnapshotPayload,
  termAverages,
  termLocks,
  users,
} from '../../db/schema/index';

/** Data the term analysis reads: a few batched, owner-scoped queries per request. */
@Injectable()
export class TermAnalysisRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findAdviserSchoolType(executor: Executor, adviserId: number) {
    const [row] = await executor.select({ schoolType: users.schoolType }).from(users).where(eq(users.id, adviserId));
    return row?.schoolType ?? null;
  }

  listClasses(executor: Executor, scope: OwnerScope) {
    return executor
      .select({ id: classes.id, code: classes.code, levelCode: levels.code, streamCode: streams.code })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .where(and(eq(classes.adviserId, scope.adviserId), eq(classes.schoolYearId, scope.yearId)))
      .orderBy(classes.code);
  }

  /** The national curriculum (not tenant data), keyed `${levelCode}|${streamCode ?? ''}`. */
  async curriculumByLevelAndStream(executor: Executor): Promise<TermAnalysisInput['curriculum']> {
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
    const out: TermAnalysisInput['curriculum'] = {};
    for (const r of rows) {
      const key = `${r.levelCode}|${r.streamCode ?? ''}`;
      (out[key] ??= []).push({ code: r.code, coefficient: Number(r.coefficient) });
    }
    return out;
  }

  listActiveStudents(executor: Executor, scope: OwnerScope) {
    return executor
      .select({
        id: students.id,
        nameAr: students.fullName,
        sex: students.sex,
        classId: enrollments.classId,
        repeating: enrollments.repeating,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
        ),
      );
  }

  listMarks(executor: Executor, scope: OwnerScope, studentIds: number[]) {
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
        ),
      );
  }

  async listTermAverages(
    executor: Executor,
    scope: OwnerScope,
    studentIds: number[],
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
        ),
      );
    return rows.map((r) => ({ ...r, value: Number(r.value) }));
  }

  /** This year's assignments: who teaches which subject in which classes. */
  async listProfessorClasses(executor: Executor, scope: OwnerScope): Promise<TermAnalysisInput['professorClasses']> {
    const rows = await executor
      .select({
        professorId: professors.id,
        nameAr: professors.fullName,
        subjectCode: professorAssignments.subjectCode,
        classId: professorAssignments.classId,
      })
      .from(professorAssignments)
      .innerJoin(professors, eq(professors.id, professorAssignments.professorId))
      .where(and(eq(professorAssignments.schoolYearId, scope.yearId), eq(professors.adviserId, scope.adviserId)));
    const byKey = new Map<string, TermAnalysisInput['professorClasses'][number]>();
    for (const r of rows) {
      const key = `${r.professorId}:${r.subjectCode}`;
      const entry = byKey.get(key) ?? { professorId: r.professorId, nameAr: r.nameAr, subjectCode: r.subjectCode, classIds: [] };
      entry.classIds.push(r.classId);
      byKey.set(key, entry);
    }
    return [...byKey.values()];
  }

  async isTermLocked(executor: Executor, scope: OwnerScope, term: string): Promise<boolean> {
    const [row] = await executor
      .select({ id: termLocks.id })
      .from(termLocks)
      .where(
        and(eq(termLocks.adviserId, scope.adviserId), eq(termLocks.schoolYearId, scope.yearId), eq(termLocks.term, term)),
      );
    return Boolean(row);
  }

  /**
   * When the term's grades or official averages last changed (annual: any term);
   * a saved copy older than this is stale.
   */
  async gradesVersion(executor: Executor, scope: OwnerScope, term: TermKey): Promise<Date | null> {
    const onTerm = (column: typeof grades.term | typeof termAverages.term): SQL | undefined =>
      term === 'ANNUAL' ? undefined : eq(column, term);
    const [[g], [a], [r]] = await Promise.all([
      executor
        .select({ at: max(grades.updatedAt) })
        .from(grades)
        .where(and(eq(grades.adviserId, scope.adviserId), eq(grades.schoolYearId, scope.yearId), onTerm(grades.term))),
      executor
        .select({ at: max(termAverages.updatedAt) })
        .from(termAverages)
        .where(
          and(
            eq(termAverages.adviserId, scope.adviserId),
            eq(termAverages.schoolYearId, scope.yearId),
            onTerm(termAverages.term),
          ),
        ),
      executor
        .select({ at: max(analysisRules.updatedAt) })
        .from(analysisRules)
        .where(eq(analysisRules.analysis, AnalysisCode.TERM_ANALYSIS)),
    ]);
    const dates = [g?.at, a?.at, r?.at].filter((d): d is Date => d instanceof Date);
    return dates.length ? new Date(Math.max(...dates.map((d) => d.getTime()))) : null;
  }

  async loadSnapshot(executor: Executor, scope: OwnerScope, term: TermKey) {
    const [row] = await executor
      .select({
        savedAt: termAnalysisSnapshots.savedAt,
        gradesVersion: termAnalysisSnapshots.gradesVersion,
        payload: termAnalysisSnapshots.payload,
      })
      .from(termAnalysisSnapshots)
      .where(
        and(
          eq(termAnalysisSnapshots.adviserId, scope.adviserId),
          eq(termAnalysisSnapshots.schoolYearId, scope.yearId),
          eq(termAnalysisSnapshots.term, term),
        ),
      );
    return row ?? null;
  }

  /** Replaces the term's latest saved copy and appends an entry to the save history. */
  async saveSnapshot(
    executor: Executor,
    scope: OwnerScope,
    term: TermKey,
    values: { savedAt: Date; gradesVersion: Date | null; payload: TermAnalysisSnapshotPayload },
  ): Promise<void> {
    await executor
      .insert(termAnalysisSnapshots)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, term, ...values })
      .onConflictDoUpdate({
        target: [termAnalysisSnapshots.adviserId, termAnalysisSnapshots.schoolYearId, termAnalysisSnapshots.term],
        set: { savedAt: values.savedAt, gradesVersion: values.gradesVersion, payload: values.payload },
      });
    await executor
      .insert(termAnalysisSnapshotHistory)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, term, ...values });
  }

  /** Lists all saved copies for this adviser, year and term (newest first). */
  listSnapshotHistory(executor: Executor, scope: OwnerScope, term: TermKey) {
    return executor
      .select({
        id: termAnalysisSnapshotHistory.id,
        savedAt: termAnalysisSnapshotHistory.savedAt,
        payload: termAnalysisSnapshotHistory.payload,
      })
      .from(termAnalysisSnapshotHistory)
      .where(
        and(
          eq(termAnalysisSnapshotHistory.adviserId, scope.adviserId),
          eq(termAnalysisSnapshotHistory.schoolYearId, scope.yearId),
          eq(termAnalysisSnapshotHistory.term, term),
        ),
      )
      .orderBy(desc(termAnalysisSnapshotHistory.savedAt), desc(termAnalysisSnapshotHistory.id));
  }

  /** Links an adviser's group to the diagnosis of the rule that proposed it. */
  async setGroupDiagnosis(executor: Executor, scope: OwnerScope, groupId: number, diagnosisId: number): Promise<void> {
    await executor
      .update(guidanceGroups)
      .set({ diagnosisId })
      .where(and(eq(guidanceGroups.id, groupId), eq(guidanceGroups.adviserId, scope.adviserId)));
  }

  /** Saved snapshot for the same term in the immediately preceding school year, if any. */
  async findPreviousYearSnapshot(executor: Executor, scope: OwnerScope, term: TermKey) {
    const [currentYear] = await executor
      .select({ order: schoolYears.order })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId));
    if (!currentYear) return null;

    const [prevYear] = await executor
      .select({ id: schoolYears.id, label: schoolYears.label })
      .from(schoolYears)
      .where(lt(schoolYears.order, currentYear.order))
      .orderBy(desc(schoolYears.order))
      .limit(1);
    if (!prevYear) return null;

    const [snap] = await executor
      .select({ savedAt: termAnalysisSnapshots.savedAt, payload: termAnalysisSnapshots.payload })
      .from(termAnalysisSnapshots)
      .where(
        and(
          eq(termAnalysisSnapshots.adviserId, scope.adviserId),
          eq(termAnalysisSnapshots.schoolYearId, prevYear.id),
          eq(termAnalysisSnapshots.term, term),
        ),
      );
    return snap ? { yearLabel: prevYear.label, savedAt: snap.savedAt, payload: snap.payload } : null;
  }

  /** Finds an existing open individual follow-up for this student & diagnosis in the current year. */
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
          eq(followUps.kind, 'INDIVIDUAL'),
          eq(followUps.studentId, studentId),
          eq(followUps.diagnosisId, diagnosisId),
          eq(followUps.status, 'OPEN'),
        ),
      )
      .limit(1);
    return row?.id ?? null;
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

    const [indivRows, followUpRows] = await Promise.all([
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
        )
        .orderBy(desc(interviews.createdAt), desc(interviews.id)),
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
            eq(followUps.kind, 'INDIVIDUAL'),
            inArray(followUps.studentId, studentIds),
            isNull(followUps.archivedAt),
          ),
        )
        .orderBy(desc(followUps.createdAt), desc(followUps.id)),
    ]);

    for (const r of indivRows) {
      if (!r.studentId || !r.diagnosisSnapshot) continue;
      const key = `${r.studentId}:${r.diagnosisSnapshot.id}`;
      if (!allowedKeys.has(key)) continue;
      if (out[key]?.interviewId === undefined) {
        out[key] = { ...out[key], interviewId: r.id };
      }
    }
    for (const r of followUpRows) {
      if (!r.studentId || !r.diagnosisId) continue;
      const key = `${r.studentId}:${r.diagnosisId}`;
      if (!allowedKeys.has(key)) continue;
      if (out[key]?.followUpId === undefined) {
        out[key] = { ...out[key], followUpId: r.id };
      }
    }
    return out;
  }
}
