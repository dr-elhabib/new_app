import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type BatchGradeInput,
  ErrorCode,
  type GradeGrid,
  type GradeGridRow,
  type GradeGridSubject,
  type GradeMatchItem,
  normalizeName,
} from '@oriachad/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  enrollments,
  gradeMatches,
  grades,
  students,
  subjects,
  levels,
  streams,
} from '../db/schema/index';
import { CurriculumService } from '../subjects/curriculum.service';
import { LockService } from './lock.service';
import { assertClassesOwned, assertStudentsOwned } from '../access/owned-ids';

@Injectable()
export class GradesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly lockService: LockService,
    private readonly curriculumService: CurriculumService,
  ) {}

  async assertUnlocked(scope: OwnerScope, term: string, db: Database = this.db): Promise<void> {
    const locked = await this.lockService.isLocked(scope, term, db);
    if (locked) {
      throw new AppError(ErrorCode.TERM_LOCKED);
    }
  }

  async saveMatches(scope: OwnerScope, items: GradeMatchItem[]): Promise<void> {
    await assertStudentsOwned(this.db, scope.adviserId, items.map((i) => i.studentId));
    for (const item of items) {
      const normName = normalizeName(item.rawName);
      await this.db
        .insert(gradeMatches)
        .values({
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          rawNormalizedName: normName,
          birthDate: item.birthDate,
          studentId: item.studentId,
        })
        .onConflictDoUpdate({
          target: [
            gradeMatches.adviserId,
            gradeMatches.schoolYearId,
            gradeMatches.rawNormalizedName,
            gradeMatches.birthDate,
          ],
          set: {
            studentId: item.studentId,
            updatedAt: new Date(),
          },
        });
    }
  }

  async getGrid(
    scope: OwnerScope,
    classId?: number,
    term: string = 'T1',
  ): Promise<GradeGrid> {
    if (!classId) {
      const dbSubjects = await this.db.select().from(subjects);
      return {
        subjects: dbSubjects.map((s) => ({ code: s.code, nameAr: s.nameAr })),
        rows: [],
      };
    }
    await assertClassesOwned(this.db, scope.adviserId, [classId]);

    const [classRow] = await this.db
      .select({ level: levels.code, stream: streams.code })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(eq(classes.id, classId));

    let gridSubjects: GradeGridSubject[];
    if (classRow) {
      const entries = await this.curriculumService.getSubjectsForClass(
        classRow.level,
        classRow.stream,
      );
      if (entries.length > 0) {
        gridSubjects = entries.map((e) => ({
          code: e.subjectCode,
          nameAr: e.nameAr,
          coefficient: e.coefficient,
        }));
      } else {
        const dbSubjects = await this.db.select().from(subjects);
        gridSubjects = dbSubjects.map((s) => ({ code: s.code, nameAr: s.nameAr }));
      }
    } else {
      const dbSubjects = await this.db.select().from(subjects);
      gridSubjects = dbSubjects.map((s) => ({ code: s.code, nameAr: s.nameAr }));
    }

    // Get active students enrolled in class
    const enrolled = await this.db
      .select({
        studentId: students.id,
        fullName: students.fullName,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.classId, classId),
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.status, 'ACTIVE'),
        ),
      );

    if (enrolled.length === 0) {
      return { subjects: gridSubjects, rows: [] };
    }

    const studentIds = enrolled.map((s) => s.studentId);
    const existingGrades = await this.db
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

    const gradesByStudent = new Map<number, Record<string, number | 'ABS' | null>>();
    for (const g of existingGrades) {
      const marksMap = gradesByStudent.get(g.studentId) ?? {};
      if (g.isAbsent) {
        marksMap[g.subjectCode] = 'ABS';
      } else {
        marksMap[g.subjectCode] = g.mark !== null ? Number(g.mark) : null;
      }
      gradesByStudent.set(g.studentId, marksMap);
    }

    const rows: GradeGridRow[] = enrolled.map((s) => ({
      studentId: s.studentId,
      fullName: s.fullName,
      marks: gradesByStudent.get(s.studentId) ?? {},
    }));

    return { subjects: gridSubjects, rows };
  }

  async batchUpdate(
    scope: OwnerScope,
    input: BatchGradeInput,
    userId?: number,
  ): Promise<{ updated: number }> {
    await this.assertUnlocked(scope, input.term);
    await assertStudentsOwned(this.db, scope.adviserId, input.changes.map((c) => c.studentId));

    let count = 0;
    await this.db.transaction(async (tx) => {
      for (const ch of input.changes) {
        // Find class for this student in this year
        const [enr] = await tx
          .select({ classId: enrollments.classId })
          .from(enrollments)
          .where(
            and(
              eq(enrollments.studentId, ch.studentId),
              eq(enrollments.schoolYearId, scope.yearId),
            ),
          );

        if (!enr) continue;

        await tx
          .insert(grades)
          .values({
            adviserId: scope.adviserId,
            schoolYearId: scope.yearId,
            term: input.term,
            studentId: ch.studentId,
            classId: enr.classId,
            subjectCode: ch.subjectCode,
            mark: ch.mark !== null ? String(ch.mark) : null,
            isAbsent: ch.isAbsent,
            updatedByUserId: userId ?? null,
          })
          .onConflictDoUpdate({
            target: [grades.studentId, grades.schoolYearId, grades.term, grades.subjectCode],
            set: {
              mark: ch.mark !== null ? String(ch.mark) : null,
              isAbsent: ch.isAbsent,
              classId: enr.classId,
              updatedByUserId: userId ?? null,
              updatedAt: new Date(),
            },
          });

        count++;
      }
    });

    return { updated: count };
  }
}
