import { Injectable } from '@nestjs/common';
import {
  AppError,
  type BuildProgramReport,
  type CreateProgramItemInput,
  defaultItemDates,
  ErrorCode,
  type ProgramItemView,
  type TaskStatus,
  type UpdateProgramItemInput,
} from '@oriachad/shared';
import { assertClassesOwned } from '../access/owned-ids';
import type { OwnerScope } from '../access/scope';
import { UnitOfWork } from '../db/unit-of-work';
import { type ProgramItemRow, YearProgramRepository } from './year-program.repository';

/** Plan defaults for cards that come from no reference card (own cards, or a missing source). */
const DEFAULT_OFFSET_DAYS = 0;
const DEFAULT_DURATION_DAYS = 7;

@Injectable()
export class YearProgramService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: YearProgramRepository,
  ) {}

  /** One item per non-archived technical card (or selected `cardIds`), plus optional `removeCardIds` for PLANNED items. */
  async build(
    scope: OwnerScope,
    cardIds?: number[],
    removeCardIds?: number[],
  ): Promise<BuildProgramReport> {
    const hasAdd = cardIds === undefined || cardIds.length > 0;
    const hasRemove = Boolean(removeCardIds && removeCardIds.length > 0);
    if (!hasAdd && !hasRemove) return { created: 0, skipped: 0 };

    return this.uow.execute(async (tx) => {
      const removed =
        hasRemove && removeCardIds
          ? await this.repo.deleteUnfinishedByCards(tx, scope, removeCardIds)
          : 0;

      if (!hasAdd) {
        return { created: 0, skipped: 0, ...(removed > 0 ? { removed } : {}) };
      }

      const year = await this.repo.findYearDates(tx, scope.yearId);
      if (!year) throw new AppError(ErrorCode.NOT_FOUND);

      const [yearHolidays, cards, planned] = await Promise.all([
        this.repo.listYearHolidays(tx, scope.yearId),
        this.repo.listActiveCardsForBuild(tx, scope, cardIds),
        this.repo.listPlannedCardIds(tx, scope),
      ]);

      const toCreate = cards.filter((c) => !planned.has(c.id));
      await this.repo.insertProgramItemsIgnoreConflicts(
        tx,
        toCreate.map((c) => {
          let plannedStart = c.plannedStart;
          let plannedEnd = c.plannedEnd;
          if (c.isPermanent) {
            plannedStart = year.startsOn;
            plannedEnd = year.endsOn;
          } else if (!plannedStart || !plannedEnd) {
            if (c.runMonth && c.runWeek) {
              const baseYear = Number(year.startsOn.slice(0, 4));
              const calYear = c.runMonth >= 8 ? baseYear : baseYear + 1;
              const startDay = Math.max(1, (c.runWeek - 1) * 7 + 1);
              const endDay = Math.min(28, c.runWeek * 7);
              plannedStart = `${calYear}-${String(c.runMonth).padStart(2, '0')}-${String(startDay).padStart(2, '0')}`;
              plannedEnd = `${calYear}-${String(c.runMonth).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;
            } else {
              const dates = defaultItemDates(
                year.startsOn,
                DEFAULT_OFFSET_DAYS,
                DEFAULT_DURATION_DAYS,
                yearHolidays,
              );
              plannedStart = dates.plannedStart;
              plannedEnd = dates.plannedEnd;
            }
          }
          return {
            adviserId: scope.adviserId,
            schoolYearId: scope.yearId,
            technicalCardId: c.id,
            titleAr: c.titleAr,
            plannedStart,
            plannedEnd,
          };
        }),
      );

      return {
        created: toCreate.length,
        skipped: cards.length - toCreate.length,
        ...(removed > 0 ? { removed } : {}),
      };
    });
  }

  async list(scope: OwnerScope, status?: TaskStatus, q?: string): Promise<ProgramItemView[]> {
    const rows = await this.repo.listItems(this.repo.executor, scope, status, q);
    return this.repo.toViews(this.repo.executor, rows);
  }

  async create(scope: OwnerScope, input: CreateProgramItemInput): Promise<ProgramItemView> {
    await assertClassesOwned(this.repo.executor, scope.adviserId, input.classIds);
    const row = await this.repo.insertItem(this.repo.executor, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      technicalCardId: null,
      titleAr: input.titleAr,
      classIds: input.classIds,
      plannedStart: input.plannedStart,
      plannedEnd: input.plannedEnd,
    });
    return (await this.repo.toViews(this.repo.executor, [row]))[0]!;
  }

  async update(
    scope: OwnerScope,
    id: number,
    input: UpdateProgramItemInput,
  ): Promise<ProgramItemView> {
    const current = await this.findOwned(scope, id);
    const plannedStart = input.plannedStart ?? current.plannedStart;
    const plannedEnd = input.plannedEnd ?? current.plannedEnd;
    if (plannedEnd < plannedStart) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'plannedEnd' });
    }
    const status = input.status ?? current.status;
    const row = await this.repo.updateItem(this.repo.executor, id, {
      plannedStart,
      plannedEnd,
      status,
      statusReason: input.status ? (input.statusReason ?? null) : current.statusReason,
      startedAt: status === 'IN_PROGRESS' && !current.startedAt ? new Date() : current.startedAt,
      updatedAt: new Date(),
    });
    return (await this.repo.toViews(this.repo.executor, [row]))[0]!;
  }

  async remove(scope: OwnerScope, id: number): Promise<void> {
    const current = await this.findOwned(scope, id);
    if (current.status === 'DONE') throw new AppError(ErrorCode.CONFLICT);
    await this.repo.deleteOwnedItem(this.repo.executor, scope, id);
  }

  async findOwned(scope: OwnerScope, id: number): Promise<ProgramItemRow> {
    const row = await this.repo.findOwnedById(this.repo.executor, scope, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return row;
  }

  toViews(rows: ProgramItemRow[]): Promise<ProgramItemView[]> {
    return this.repo.toViews(this.repo.executor, rows);
  }
}
