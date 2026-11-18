import { Inject, Injectable } from '@nestjs/common';
import {
  type ClassCompleteness,
  completeness,
  ErrorCode,
  formatClassCodeAr,
  AppError,
} from '@oriachad/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  auditLog,
  classes,
  enrollments,
  grades,
  levels,
  professorAssignments,
  streams,
  students,
  termLocks,
} from '../db/schema/index';
import { CurriculumService } from '../subjects/curriculum.service';

@Injectable()
export class LockService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly curriculumService: CurriculumService,
  ) {}

  async isLocked(scope: OwnerScope, term: string, db: Database = this.db): Promise<boolean> {
    const [row] = await db
      .select({ id: termLocks.id })
      .from(termLocks)
      .where(
        and(
          eq(termLocks.adviserId, scope.adviserId),
          eq(termLocks.schoolYearId, scope.yearId),
          eq(termLocks.term, term),
        ),
      );
    return !!row;
  }

  async lock(scope: OwnerScope, term: string, userId?: number): Promise<void> {
    const locked = await this.isLocked(scope, term);
    if (locked) {
      throw new AppError(ErrorCode.TERM_LOCKED);
    }

    await this.db.insert(termLocks).values({
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      term,
      lockedByUserId: userId ?? null,
    });
  }

  async unlock(scope: OwnerScope, term: string, userId?: number): Promise<void> {
    await this.db
      .delete(termLocks)
      .where(
        and(
          eq(termLocks.adviserId, scope.adviserId),
          eq(termLocks.schoolYearId, scope.yearId),
          eq(termLocks.term, term),
        ),
      );

    await this.db.insert(auditLog).values({
      actorUserId: userId ?? null,
      action: 'TERM_UNLOCKED',
      targetType: 'TERM',
      targetId: `${scope.yearId}:${term}`,
      meta: JSON.stringify({ adviserId: scope.adviserId, schoolYearId: scope.yearId, term }),
    });
  }

  async getCompleteness(
    scope: OwnerScope,
    term: string,
    filters?: { q?: string; status?: string },
  ): Promise<{ locked: boolean; classes: Array<ClassCompleteness & { classCode: string }> }> {
    const locked = await this.isLocked(scope, term);

    // 1. Fetch classes for this adviser & year
    const classRows = await this.db
      .select({ id: classes.id, code: classes.code, level: levels.code, stream: streams.code })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(
        and(
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
        ),
      )
      .orderBy(classes.code);

    if (classRows.length === 0) {
      return { locked, classes: [] };
    }

    const classIds = classRows.map((c) => c.id);

    // 2. Count active students per class
    const studentCounts = await this.db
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
      .groupBy(enrollments.classId);

    const studentMap = new Map<number, number>();
    for (const sc of studentCounts) {
      studentMap.set(sc.classId, Number(sc.count));
    }

    // 3. Expected subjects per class:
    // Assigned subjects first
    const assigned = await this.db
      .select({
        classId: professorAssignments.classId,
        subjectCode: professorAssignments.subjectCode,
      })
      .from(professorAssignments)
      .where(
        and(
          inArray(professorAssignments.classId, classIds),
          eq(professorAssignments.schoolYearId, scope.yearId),
        ),
      );

    const assignedByClass = new Map<number, Set<string>>();
    for (const a of assigned) {
      if (!assignedByClass.has(a.classId)) {
        assignedByClass.set(a.classId, new Set());
      }
      assignedByClass.get(a.classId)!.add(a.subjectCode);
    }

    // Also get subjects seen in grades per class/level when no assignment exists
    const gradesSubjects = await this.db
      .select({
        classId: grades.classId,
        subjectCode: grades.subjectCode,
      })
      .from(grades)
      .where(
        and(
          inArray(grades.classId, classIds),
          eq(grades.schoolYearId, scope.yearId),
        ),
      );

    const gradesByClass = new Map<number, Set<string>>();
    for (const g of gradesSubjects) {
      if (!gradesByClass.has(g.classId)) {
        gradesByClass.set(g.classId, new Set());
      }
      gradesByClass.get(g.classId)!.add(g.subjectCode);
    }

    const expected = await Promise.all(
      classRows.map(async (c) => {
        const curriculumEntries = await this.curriculumService.getSubjectsForClass(
          c.level,
          c.stream,
        );

        let subjectsList: string[];
        if (curriculumEntries.length > 0) {
          subjectsList = curriculumEntries
            .filter((e) => e.subjectCode !== 'TAM')
            .map((e) => e.subjectCode);
        } else {
          const assignedSet = assignedByClass.get(c.id);
          if (assignedSet && assignedSet.size > 0) {
            subjectsList = Array.from(assignedSet);
          } else {
            const gradeSet = gradesByClass.get(c.id);
            subjectsList = gradeSet ? Array.from(gradeSet) : [];
          }
        }

        return {
          classId: c.id,
          subjects: subjectsList,
          students: studentMap.get(c.id) ?? 0,
        };
      }),
    );

    // 4. Present marks per class & subject
    const presentRows = await this.db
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
      .groupBy(grades.classId, grades.subjectCode);

    const present = presentRows.map((p) => ({
      classId: p.classId,
      subjectCode: p.subjectCode,
      count: Number(p.count),
    }));

    // 5. Compute completeness
    const completenessList = completeness(expected, present);

    const classCodeMap = new Map(classRows.map((c) => [c.id, c.code]));
    const resultClasses = completenessList.map((cl) => ({
      ...cl,
      classCode: classCodeMap.get(cl.classId) ?? '',
    }));

    let filteredClasses = resultClasses;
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

    return {
      locked,
      classes: filteredClasses,
    };
  }
}
