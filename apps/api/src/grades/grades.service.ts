import { Injectable } from '@nestjs/common';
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
import { assertClassesOwned, assertStudentsOwned } from '../access/owned-ids';
import type { OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import { DomainEvent } from '../common/events.types';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { CurriculumService } from '../subjects/curriculum.service';
import { GradesRepository } from './grades.repository';
import { LockService } from './lock.service';

@Injectable()
export class GradesService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: GradesRepository,
    private readonly lockService: LockService,
    private readonly curriculumService: CurriculumService,
    private readonly events: AppEvents,
  ) {}

  async assertUnlocked(
    scope: OwnerScope,
    term: string,
    executor: Executor = this.repo.executor,
  ): Promise<void> {
    if (await this.lockService.isLocked(scope, term, executor)) {
      throw new AppError(ErrorCode.TERM_LOCKED);
    }
  }

  async saveMatches(scope: OwnerScope, items: GradeMatchItem[]): Promise<void> {
    await assertStudentsOwned(
      this.repo.executor,
      scope.adviserId,
      items.map((i) => i.studentId),
    );
    await this.uow.execute(async (tx) => {
      for (const item of items) {
        await this.repo.upsertMatch(
          tx,
          scope,
          normalizeName(item.rawName),
          item.birthDate,
          item.studentId,
        );
      }
    });
  }

  async getGrid(scope: OwnerScope, classId?: number, term = 'T1'): Promise<GradeGrid> {
    if (!classId) {
      const dbSubjects = await this.repo.listAllSubjects(this.repo.executor);
      return {
        subjects: dbSubjects.map((s) => ({ code: s.code, nameAr: s.nameAr })),
        rows: [],
      };
    }

    await assertClassesOwned(this.repo.executor, scope.adviserId, [classId]);
    const classRow = await this.repo.findClassLevelAndStream(this.repo.executor, classId);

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
        const dbSubjects = await this.repo.listAllSubjects(this.repo.executor);
        gridSubjects = dbSubjects.map((s) => ({ code: s.code, nameAr: s.nameAr }));
      }
    } else {
      const dbSubjects = await this.repo.listAllSubjects(this.repo.executor);
      gridSubjects = dbSubjects.map((s) => ({ code: s.code, nameAr: s.nameAr }));
    }

    const enrolled = await this.repo.listActiveStudentsInClass(
      this.repo.executor,
      classId,
      scope.yearId,
    );
    if (enrolled.length === 0) return { subjects: gridSubjects, rows: [] };

    const existingGrades = await this.repo.listGradesForStudents(
      this.repo.executor,
      scope,
      term,
      enrolled.map((s) => s.studentId),
    );

    const gradesByStudent = new Map<number, Record<string, number | 'ABS' | null>>();
    for (const g of existingGrades) {
      const marksMap = gradesByStudent.get(g.studentId) ?? {};
      marksMap[g.subjectCode] = g.isAbsent ? 'ABS' : g.mark !== null ? Number(g.mark) : null;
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
    await assertStudentsOwned(
      this.repo.executor,
      scope.adviserId,
      input.changes.map((c) => c.studentId),
    );

    let count = 0;
    await this.uow.execute(async (tx) => {
      const classByStudent = await this.repo.findEnrollmentClassMap(
        tx,
        input.changes.map((c) => c.studentId),
        scope.yearId,
      );

      for (const ch of input.changes) {
        const classId = classByStudent.get(ch.studentId);
        if (!classId) continue;

        await this.repo.upsertGrade(tx, {
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          term: input.term,
          studentId: ch.studentId,
          classId,
          subjectCode: ch.subjectCode,
          mark: ch.mark !== null ? String(ch.mark) : null,
          isAbsent: ch.isAbsent,
          updatedByUserId: userId ?? null,
        });
        count++;
      }
    });

    if (count > 0) {
      await this.events.emitDomain(DomainEvent.GRADES_COMPLETENESS_CHANGED, {
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        term: input.term,
      });
      await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        route: '/data/grades',
      });
    }

    return { updated: count };
  }
}
