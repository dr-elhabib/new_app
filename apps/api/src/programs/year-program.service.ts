import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type BuildProgramReport,
  type CreateProgramItemInput,
  defaultItemDates,
  ErrorCode,
  isOverdue,
  type ProgramItemView,
  type TaskStatus,
  type UpdateProgramItemInput,
} from '@oriachad/shared';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  holidays,
  programItems,
  referenceCards,
  schoolYears,
  technicalCards,
  taskStepSnapshots,
  technicalCardSteps,
} from '../db/schema/index';
import { assertClassesOwned } from '../access/owned-ids';

/** Plan defaults for cards that come from no reference card (own cards, or a missing source). */
const DEFAULT_OFFSET_DAYS = 0;
const DEFAULT_DURATION_DAYS = 7;

type ItemRow = typeof programItems.$inferSelect;

@Injectable()
export class YearProgramService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** One item per non-archived technical card that has none yet this year. Idempotent. */
  async build(scope: OwnerScope): Promise<BuildProgramReport> {
    const [year] = await this.db
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId));
    if (!year) throw new AppError(ErrorCode.NOT_FOUND);

    const yearHolidays = await this.db
      .select({ startsOn: holidays.startsOn, endsOn: holidays.endsOn })
      .from(holidays)
      .where(eq(holidays.schoolYearId, scope.yearId));

    const cards = await this.db
      .select({
        id: technicalCards.id,
        titleAr: technicalCards.titleAr,
        plannedStart: technicalCards.plannedStart,
        plannedEnd: technicalCards.plannedEnd,
        runMonth: sql<number | null>`COALESCE(${technicalCards.runMonth}, ${referenceCards.runMonth})`,
        runWeek: sql<number | null>`COALESCE(${technicalCards.runWeek}, ${referenceCards.runWeek})`,
      })
      .from(technicalCards)
      .leftJoin(referenceCards, eq(referenceCards.id, technicalCards.sourceCardId))
      .where(and(ownedBy(technicalCards, scope), isNull(technicalCards.archivedAt)));

    const existing = await this.db
      .select({ cardId: programItems.technicalCardId })
      .from(programItems)
      .where(ownedBy(programItems, scope));
    const planned = new Set(existing.map((e) => e.cardId));

    const toCreate = cards.filter((c) => !planned.has(c.id));
    if (toCreate.length > 0) {
      await this.db
        .insert(programItems)
        .values(
          toCreate.map((c) => {
            let plannedStart = c.plannedStart;
            let plannedEnd = c.plannedEnd;
            if (!plannedStart || !plannedEnd) {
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
        )
        .onConflictDoNothing();
    }
    return { created: toCreate.length, skipped: cards.length - toCreate.length };
  }

  async list(scope: OwnerScope, status?: TaskStatus, q?: string): Promise<ProgramItemView[]> {
    const rows = await this.db
      .select()
      .from(programItems)
      .where(
        and(
          ownedBy(programItems, scope),
          isNull(programItems.archivedAt),
          status ? eq(programItems.status, status) : undefined,
          q ? sql`${programItems.titleAr} ilike ${'%' + q + '%'}` : undefined,
        ),
      )
      .orderBy(programItems.plannedStart, programItems.id);
    return this.toViews(rows);
  }

  async create(scope: OwnerScope, input: CreateProgramItemInput): Promise<ProgramItemView> {
    await assertClassesOwned(this.db, scope.adviserId, input.classIds);
    const [row] = await this.db
      .insert(programItems)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        technicalCardId: null,
        titleAr: input.titleAr,
        classIds: input.classIds,
        plannedStart: input.plannedStart,
        plannedEnd: input.plannedEnd,
      })
      .returning();
    return (await this.toViews([row!]))[0]!;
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
    const [row] = await this.db
      .update(programItems)
      .set({
        plannedStart,
        plannedEnd,
        status,
        statusReason: input.status ? (input.statusReason ?? null) : current.statusReason,
        startedAt:
          status === 'IN_PROGRESS' && !current.startedAt ? new Date() : current.startedAt,
        updatedAt: sql`now()`,
      })
      .where(eq(programItems.id, id))
      .returning();
    return (await this.toViews([row!]))[0]!;
  }

  async findOwned(scope: OwnerScope, id: number): Promise<ItemRow> {
    const [row] = await this.db
      .select()
      .from(programItems)
      .where(and(eq(programItems.id, id), ownedBy(programItems, scope)));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return row;
  }

  /** Started tasks count their own step snapshots; others count the card's steps. */
  async toViews(rows: ItemRow[]): Promise<ProgramItemView[]> {
    const cardIds = rows.map((r) => r.technicalCardId).filter((x): x is number => x !== null);
    const counts = cardIds.length
      ? await this.db
          .select({
            cardId: technicalCardSteps.technicalCardId,
            total: sql<number>`count(*)::int`,
          })
          .from(technicalCardSteps)
          .where(inArray(technicalCardSteps.technicalCardId, cardIds))
          .groupBy(technicalCardSteps.technicalCardId)
      : [];
    const totals = new Map(counts.map((c) => [c.cardId, c.total]));
    const itemIds = rows.map((r) => r.id);
    const snaps = itemIds.length
      ? await this.db
          .select({
            itemId: taskStepSnapshots.programItemId,
            total: sql<number>`count(*)::int`,
            done: sql<number>`count(${taskStepSnapshots.doneOn})::int`,
          })
          .from(taskStepSnapshots)
          .where(inArray(taskStepSnapshots.programItemId, itemIds))
          .groupBy(taskStepSnapshots.programItemId)
      : [];
    const snapProgress = new Map(snaps.map((p) => [p.itemId, { done: p.done, total: p.total }]));
    const now = new Date();
    return rows.map((r) => ({
      id: r.id,
      technicalCardId: r.technicalCardId,
      titleAr: r.titleAr,
      classIds: r.classIds,
      plannedStart: r.plannedStart,
      plannedEnd: r.plannedEnd,
      status: r.status,
      statusReason: r.statusReason,
      startedAt: r.startedAt?.toISOString() ?? null,
      doneAt: r.doneAt?.toISOString() ?? null,
      overdue: isOverdue(r, now),
      progress: snapProgress.get(r.id) ?? {
        done: 0,
        total: r.technicalCardId ? (totals.get(r.technicalCardId) ?? 0) : 0,
      },
    }));
  }
}
