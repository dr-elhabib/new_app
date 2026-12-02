import { Inject, Injectable } from '@nestjs/common';
import {
  type ClassCompleteness,
  completeness,
  formatClassCodeAr,
  type StoredTermAverage,
} from '@oriachad/shared';
import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  auditLog,
  classes,
  enrollments,
  gradeMatches,
  grades,
  levels,
  professorAssignments,
  schoolYears,
  streams,
  students,
  subjects,
  termAverages,
  termLocks,
} from '../db/schema/index';

@Injectable()
export class GradesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async upsertMatch(
    executor: Executor,
    scope: OwnerScope,
    rawNormalizedName: string,
    birthDate: string,
    studentId: number | null,
  ): Promise<void> {
    await executor
      .insert(gradeMatches)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        rawNormalizedName,
        birthDate,
        studentId,
      })
      .onConflictDoUpdate({
        target: [
          gradeMatches.adviserId,
          gradeMatches.schoolYearId,
          gradeMatches.rawNormalizedName,
          gradeMatches.birthDate,
        ],
        set: { studentId, updatedAt: new Date() },
      });
  }

  listAllSubjects(executor: Executor = this.db) {
    return executor.select().from(subjects);
  }

  async findClassLevelAndStream(executor: Executor = this.db, classId: number) {
    const [row] = await executor
      .select({ level: levels.code, stream: streams.code })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(eq(classes.id, classId));
    return row ?? null;
  }

  listActiveStudentsInClass(executor: Executor = this.db, classId: number, yearId: number) {
    return executor
      .select({ studentId: students.id, fullName: students.fullName })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.classId, classId),
          eq(enrollments.schoolYearId, yearId),
          eq(students.status, 'ACTIVE'),
        ),
      );
  }

  listGradesForStudents(
    executor: Executor = this.db,
    scope: OwnerScope,
    term: string,
    studentIds: number[],
  ) {
    if (studentIds.length === 0) return Promise.resolve([]);
    return executor
      .select()
      .from(grades)
      .where(
        and(
          eq(grades.adviserId, scope.adviserId),
          eq(grades.schoolYearId, scope.yearId),
          eq(grades.term, term),
          inArray(grades.studentId, studentIds),
        ),
      );
  }

  async findEnrollmentClassMap(
    executor: Executor,
    studentIds: number[],
    yearId: number,
  ): Promise<Map<number, number>> {
    if (studentIds.length === 0) return new Map();
    const rows = await executor
      .select({ studentId: enrollments.studentId, classId: enrollments.classId })
      .from(enrollments)
      .where(and(inArray(enrollments.studentId, studentIds), eq(enrollments.schoolYearId, yearId)));
    return new Map(rows.map((r) => [r.studentId, r.classId]));
  }

  async upsertGrade(
    executor: Executor,
    values: typeof grades.$inferInsert,
  ): Promise<void> {
    await executor
      .insert(grades)
      .values(values)
      .onConflictDoUpdate({
        target: [grades.studentId, grades.schoolYearId, grades.term, grades.subjectCode],
        set: {
          mark: values.mark,
          isAbsent: values.isAbsent,
          classId: values.classId,
          updatedByUserId: values.updatedByUserId,
          updatedAt: new Date(),
        },
      });
  }

  // ── Official term averages (decision D1) ──────────────────────────

  async listTermAveragesForStudents(
    executor: Executor,
    scope: OwnerScope,
    term: string,
    studentIds: number[],
  ): Promise<Map<number, StoredTermAverage>> {
    if (studentIds.length === 0) return new Map();
    const rows = await executor
      .select({
        studentId: termAverages.studentId,
        value: termAverages.value,
        source: termAverages.source,
      })
      .from(termAverages)
      .where(
        and(
          eq(termAverages.adviserId, scope.adviserId),
          eq(termAverages.schoolYearId, scope.yearId),
          eq(termAverages.term, term),
          inArray(termAverages.studentId, studentIds),
        ),
      );
    return new Map(rows.map((r) => [r.studentId, { value: Number(r.value), source: r.source }]));
  }

  /** One statement for the whole batch; a student's existing average for the term is replaced. */
  async upsertTermAverages(
    executor: Executor,
    values: Array<typeof termAverages.$inferInsert>,
  ): Promise<void> {
    if (values.length === 0) return;
    await executor
      .insert(termAverages)
      .values(values)
      .onConflictDoUpdate({
        target: [termAverages.studentId, termAverages.schoolYearId, termAverages.term],
        set: {
          value: sql`excluded.value`,
          source: sql`excluded.source`,
          classId: sql`excluded.class_id`,
          updatedByUserId: sql`excluded.updated_by_user_id`,
          updatedAt: new Date(),
        },
      });
  }

  async deleteTermAverages(
    executor: Executor,
    scope: OwnerScope,
    term: string,
    studentIds: number[],
  ): Promise<void> {
    if (studentIds.length === 0) return;
    await executor
      .delete(termAverages)
      .where(
        and(
          eq(termAverages.adviserId, scope.adviserId),
          eq(termAverages.schoolYearId, scope.yearId),
          eq(termAverages.term, term),
          inArray(termAverages.studentId, studentIds),
        ),
      );
  }

  // ── Term Locks & Completeness ─────────────────────────────────────

  async isTermLocked(
    executor: Executor = this.db,
    scope: OwnerScope,
    term: string,
  ): Promise<boolean> {
    const [row] = await executor
      .select({ id: termLocks.id })
      .from(termLocks)
      .where(
        and(
          eq(termLocks.adviserId, scope.adviserId),
          eq(termLocks.schoolYearId, scope.yearId),
          eq(termLocks.term, term),
        ),
      );
    return Boolean(row);
  }

  async insertTermLock(
    executor: Executor = this.db,
    values: typeof termLocks.$inferInsert,
  ): Promise<void> {
    await executor.insert(termLocks).values(values);
  }

  async deleteTermLock(executor: Executor, scope: OwnerScope, term: string): Promise<void> {
    await executor
      .delete(termLocks)
      .where(
        and(
          eq(termLocks.adviserId, scope.adviserId),
          eq(termLocks.schoolYearId, scope.yearId),
          eq(termLocks.term, term),
        ),
      );
  }

  async recordAudit(executor: Executor, entry: typeof auditLog.$inferInsert): Promise<void> {
    await executor.insert(auditLog).values(entry);
  }

  async getCompletenessData(
    executor: Executor = this.db,
    scope: OwnerScope,
    term: string,
  ) {
    const classRows = await executor
      .select({ id: classes.id, code: classes.code, level: levels.code, stream: streams.code })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(and(eq(classes.adviserId, scope.adviserId), eq(classes.schoolYearId, scope.yearId)))
      .orderBy(classes.code);

    if (classRows.length === 0) {
      return {
        classRows,
        studentMap: new Map<number, number>(),
        assignedByClass: new Map<number, Set<string>>(),
        gradesByClass: new Map<number, Set<string>>(),
        present: [] as Array<{ classId: number; subjectCode: string; count: number }>,
      };
    }

    const classIds = classRows.map((c) => c.id);
    const [studentCounts, assigned, gradesSubjects, presentRows] = await Promise.all([
      executor
        .select({
          classId: enrollments.classId,
          count: sql<number>`count(distinct ${students.id})::int`,
        })
        .from(enrollments)
        .innerJoin(students, eq(enrollments.studentId, students.id))
        .where(
          and(
            inArray(enrollments.classId, classIds),
            eq(enrollments.schoolYearId, scope.yearId),
            eq(students.status, 'ACTIVE'),
          ),
        )
        .groupBy(enrollments.classId),
      executor
        .select({ classId: professorAssignments.classId, subjectCode: professorAssignments.subjectCode })
        .from(professorAssignments)
        .where(
          and(
            inArray(professorAssignments.classId, classIds),
            eq(professorAssignments.schoolYearId, scope.yearId),
          ),
        ),
      executor
        .select({ classId: grades.classId, subjectCode: grades.subjectCode })
        .from(grades)
        .where(and(inArray(grades.classId, classIds), eq(grades.schoolYearId, scope.yearId))),
      executor
        .select({
          classId: grades.classId,
          subjectCode: grades.subjectCode,
          count: sql<number>`count(distinct ${grades.studentId})::int`,
        })
        .from(grades)
        .innerJoin(students, eq(grades.studentId, students.id))
        .where(
          and(
            inArray(grades.classId, classIds),
            eq(grades.schoolYearId, scope.yearId),
            eq(grades.term, term),
            eq(students.status, 'ACTIVE'),
            sql`(${grades.mark} is not null or ${grades.isAbsent} = true)`,
          ),
        )
        .groupBy(grades.classId, grades.subjectCode),
    ]);

    const studentMap = new Map(studentCounts.map((sc) => [sc.classId, Number(sc.count)]));
    const assignedByClass = new Map<number, Set<string>>();
    for (const a of assigned) {
      if (!assignedByClass.has(a.classId)) assignedByClass.set(a.classId, new Set());
      assignedByClass.get(a.classId)!.add(a.subjectCode);
    }
    const gradesByClass = new Map<number, Set<string>>();
    for (const g of gradesSubjects) {
      if (!gradesByClass.has(g.classId)) gradesByClass.set(g.classId, new Set());
      gradesByClass.get(g.classId)!.add(g.subjectCode);
    }

    return {
      classRows,
      studentMap,
      assignedByClass,
      gradesByClass,
      present: presentRows.map((p) => ({
        classId: p.classId,
        subjectCode: p.subjectCode,
        count: Number(p.count),
      })),
    };
  }

  buildCompletenessResult(
    locked: boolean,
    classRows: Array<{ id: number; code: string }>,
    expected: Array<{ classId: number; subjects: string[]; students: number }>,
    present: Array<{ classId: number; subjectCode: string; count: number }>,
    filters?: { q?: string; status?: string },
  ): { locked: boolean; classes: Array<ClassCompleteness & { classCode: string }> } {
    const classCodeMap = new Map(classRows.map((c) => [c.id, c.code]));
    let filteredClasses = completeness(expected, present).map((cl) => ({
      ...cl,
      classCode: classCodeMap.get(cl.classId) ?? '',
    }));

    if (filters?.status === 'COMPLETE') {
      filteredClasses = filteredClasses.filter((c) => c.percent === 100);
    } else if (filters?.status === 'INCOMPLETE') {
      filteredClasses = filteredClasses.filter((c) => c.percent < 100);
    }
    if (filters?.q?.trim()) {
      const q = filters.q.trim().toLowerCase();
      filteredClasses = filteredClasses.filter(
        (c) =>
          c.classCode.toLowerCase().includes(q) ||
          formatClassCodeAr(c.classCode).includes(filters.q!.trim()) ||
          c.missingSubjects.some((s) => s.toLowerCase().includes(q)),
      );
    }

    return { locked, classes: filteredClasses };
  }

  listActiveStudentsForMatching(executor: Executor = this.db, adviserId: number) {
    return executor
      .select({
        id: students.id,
        fullName: students.fullName,
        normalizedName: students.normalizedName,
        birthDate: students.birthDate,
      })
      .from(students)
      .where(and(eq(students.adviserId, adviserId), eq(students.status, 'ACTIVE')));
  }

  listRememberedMatches(executor: Executor = this.db, scope: OwnerScope) {
    return executor
      .select()
      .from(gradeMatches)
      .where(and(eq(gradeMatches.adviserId, scope.adviserId), eq(gradeMatches.schoolYearId, scope.yearId)));
  }

  async hasPreviousYearGrades(executor: Executor = this.db, scope: OwnerScope): Promise<boolean> {
    const [current] = await executor
      .select({ order: schoolYears.order })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId))
      .limit(1);

    let targetYearId = scope.yearId;
    if (current) {
      const [prev] = await executor
        .select({ id: schoolYears.id })
        .from(schoolYears)
        .where(lt(schoolYears.order, current.order))
        .orderBy(desc(schoolYears.order))
        .limit(1);
      if (prev) targetYearId = prev.id;
    }

    const [row] = await executor
      .select({ id: grades.id })
      .from(grades)
      .where(and(eq(grades.adviserId, scope.adviserId), eq(grades.schoolYearId, targetYearId)))
      .limit(1);
    return Boolean(row);
  }
}
