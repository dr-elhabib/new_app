import { Injectable } from '@nestjs/common';
import { AppError, type ClassCompleteness, ErrorCode } from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { CurriculumService } from '../subjects/curriculum.service';
import { GradesRepository } from './grades.repository';

@Injectable()
export class LockService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: GradesRepository,
    private readonly curriculumService: CurriculumService,
  ) {}

  isLocked(
    scope: OwnerScope,
    term: string,
    executor: Executor = this.repo.executor,
  ): Promise<boolean> {
    return this.repo.isTermLocked(executor, scope, term);
  }

  async lock(scope: OwnerScope, term: string, userId?: number): Promise<void> {
    await this.uow.execute(async (tx) => {
      if (await this.isLocked(scope, term, tx)) {
        throw new AppError(ErrorCode.TERM_LOCKED);
      }
      await this.repo.insertTermLock(tx, {
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        term,
        lockedByUserId: userId ?? null,
      });
      await this.repo.recordAudit(tx, {
        actorUserId: userId ?? null,
        action: 'TERM_LOCKED',
        targetType: 'TERM',
        targetId: `${scope.yearId}:${term}`,
        meta: JSON.stringify({ adviserId: scope.adviserId, schoolYearId: scope.yearId, term }),
      });
    });
  }

  async unlock(scope: OwnerScope, term: string, userId?: number): Promise<void> {
    await this.uow.execute(async (tx) => {
      await this.repo.deleteTermLock(tx, scope, term);
      await this.repo.recordAudit(tx, {
        actorUserId: userId ?? null,
        action: 'TERM_UNLOCKED',
        targetType: 'TERM',
        targetId: `${scope.yearId}:${term}`,
        meta: JSON.stringify({ adviserId: scope.adviserId, schoolYearId: scope.yearId, term }),
      });
    });
  }

  async getCompleteness(
    scope: OwnerScope,
    term: string,
    filters?: { q?: string; status?: string },
  ): Promise<{ locked: boolean; classes: Array<ClassCompleteness & { classCode: string }> }> {
    const locked = await this.isLocked(scope, term);
    const data = await this.repo.getCompletenessData(this.repo.executor, scope, term);
    if (data.classRows.length === 0) return { locked, classes: [] };

    const expected = await Promise.all(
      data.classRows.map(async (c) => {
        const curriculumEntries = await this.curriculumService.getSubjectsForClass(c.level, c.stream);
        let subjectsList: string[];
        if (curriculumEntries.length > 0) {
          subjectsList = curriculumEntries
            .filter((e) => e.subjectCode !== 'TAM')
            .map((e) => e.subjectCode);
        } else {
          const assignedSet = data.assignedByClass.get(c.id);
          if (assignedSet && assignedSet.size > 0) {
            subjectsList = Array.from(assignedSet);
          } else {
            const gradeSet = data.gradesByClass.get(c.id);
            subjectsList = gradeSet ? Array.from(gradeSet) : [];
          }
        }
        return {
          classId: c.id,
          subjects: subjectsList,
          students: data.studentMap.get(c.id) ?? 0,
        };
      }),
    );

    return this.repo.buildCompletenessResult(locked, data.classRows, expected, data.present, filters);
  }
}
