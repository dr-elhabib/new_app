import { Inject, Injectable } from '@nestjs/common';
import {
  isOverdue,
  type ProgramItemView,
  type TaskStatus,
} from '@oriachad/shared';
import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  holidays,
  programItems,
  referenceCards,
  schoolYears,
  taskStepSnapshots,
  tcCategories,
  technicalCards,
  technicalCardSteps,
} from '../db/schema/index';

export type ProgramItemRow = typeof programItems.$inferSelect;

@Injectable()
export class YearProgramRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async deleteUnfinishedByCards(
    executor: Executor,
    scope: OwnerScope,
    removeCardIds: number[],
  ): Promise<number> {
    if (removeCardIds.length === 0) return 0;
    const deleted = await executor
      .delete(programItems)
      .where(
        and(
          ownedBy(programItems, scope),
          inArray(programItems.technicalCardId, removeCardIds),
          ne(programItems.status, 'DONE'),
        ),
      )
      .returning();
    return deleted.length;
  }

  async findYearDates(
    executor: Executor,
    yearId: number,
  ): Promise<{ startsOn: string; endsOn: string } | null> {
    const [year] = await executor
      .select({ startsOn: schoolYears.startsOn, endsOn: schoolYears.endsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, yearId));
    return year ?? null;
  }

  async listYearHolidays(
    executor: Executor,
    yearId: number,
  ): Promise<Array<{ startsOn: string; endsOn: string }>> {
    return executor
      .select({ startsOn: holidays.startsOn, endsOn: holidays.endsOn })
      .from(holidays)
      .where(eq(holidays.schoolYearId, yearId));
  }

  async listActiveCardsForBuild(
    executor: Executor,
    scope: OwnerScope,
    cardIds?: number[],
  ) {
    return executor
      .select({
        id: technicalCards.id,
        titleAr: technicalCards.titleAr,
        isPermanent: technicalCards.isPermanent,
        plannedStart: technicalCards.plannedStart,
        plannedEnd: technicalCards.plannedEnd,
        runMonth: sql<number | null>`COALESCE(${technicalCards.runMonth}, ${referenceCards.runMonth})`,
        runWeek: sql<number | null>`COALESCE(${technicalCards.runWeek}, ${referenceCards.runWeek})`,
      })
      .from(technicalCards)
      .leftJoin(referenceCards, eq(referenceCards.id, technicalCards.sourceCardId))
      .where(
        and(
          ownedBy(technicalCards, scope),
          isNull(technicalCards.archivedAt),
          cardIds ? inArray(technicalCards.id, cardIds) : undefined,
        ),
      );
  }

  async listPlannedCardIds(executor: Executor, scope: OwnerScope): Promise<Set<number | null>> {
    const existing = await executor
      .select({ cardId: programItems.technicalCardId })
      .from(programItems)
      .where(ownedBy(programItems, scope));
    return new Set(existing.map((e) => e.cardId));
  }

  async insertProgramItemsIgnoreConflicts(
    executor: Executor,
    values: Array<typeof programItems.$inferInsert>,
  ): Promise<void> {
    if (values.length === 0) return;
    await executor.insert(programItems).values(values).onConflictDoNothing();
  }

  async listItems(
    executor: Executor = this.db,
    scope: OwnerScope,
    status?: TaskStatus,
    q?: string,
  ): Promise<ProgramItemRow[]> {
    return executor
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
  }

  async insertItem(
    executor: Executor = this.db,
    values: typeof programItems.$inferInsert,
  ): Promise<ProgramItemRow> {
    const [row] = await executor.insert(programItems).values(values).returning();
    return row!;
  }

  async updateItem(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof programItems.$inferInsert>,
  ): Promise<ProgramItemRow> {
    const [row] = await executor
      .update(programItems)
      .set(values)
      .where(eq(programItems.id, id))
      .returning();
    return row!;
  }

  async deleteOwnedItem(executor: Executor = this.db, scope: OwnerScope, id: number): Promise<void> {
    await executor
      .delete(programItems)
      .where(and(eq(programItems.id, id), ownedBy(programItems, scope)));
  }

  async findOwnedById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<ProgramItemRow | null> {
    const [row] = await executor
      .select()
      .from(programItems)
      .where(and(eq(programItems.id, id), ownedBy(programItems, scope)));
    return row ?? null;
  }

  async toViews(executor: Executor = this.db, rows: ProgramItemRow[]): Promise<ProgramItemView[]> {
    const cardIds = rows.map((r) => r.technicalCardId).filter((x): x is number => x !== null);
    const [counts, cardCats] = cardIds.length
      ? await Promise.all([
          executor
            .select({
              cardId: technicalCardSteps.technicalCardId,
              total: sql<number>`count(*)::int`,
            })
            .from(technicalCardSteps)
            .where(inArray(technicalCardSteps.technicalCardId, cardIds))
            .groupBy(technicalCardSteps.technicalCardId),
          executor
            .select({
              cardId: technicalCards.id,
              category: technicalCards.category,
              catCode: tcCategories.code,
              catNameAr: tcCategories.nameAr,
              cardCode: referenceCards.code,
              audience: referenceCards.audience,
              isPermanent: technicalCards.isPermanent,
              runMonth: sql<number | null>`COALESCE(${technicalCards.runMonth}, ${referenceCards.runMonth})`,
              runWeek: sql<number | null>`COALESCE(${technicalCards.runWeek}, ${referenceCards.runWeek})`,
            })
            .from(technicalCards)
            .leftJoin(tcCategories, eq(tcCategories.id, technicalCards.categoryId))
            .leftJoin(referenceCards, eq(referenceCards.id, technicalCards.sourceCardId))
            .where(inArray(technicalCards.id, cardIds)),
        ])
      : [[], []];

    const totals = new Map(counts.map((c) => [c.cardId, c.total]));
    const categoryCodes = new Map(
      cardCats.map((c) => [c.cardId, (c.catCode || c.category || '').trim().toUpperCase() || null]),
    );
    const cardMeta = new Map(
      cardCats.map((c) => [
        c.cardId,
        {
          cardCode: c.cardCode ?? null,
          categoryNameAr: c.catNameAr ?? null,
          audience: c.audience ?? null,
        },
      ]),
    );
    const permanentCards = new Map(cardCats.map((c) => [c.cardId, c.isPermanent]));
    const cardSchedule = new Map(
      cardCats.map((c) => [c.cardId, { runMonth: c.runMonth, runWeek: c.runWeek }]),
    );

    const itemIds = rows.map((r) => r.id);
    const snaps = itemIds.length
      ? await executor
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

    return rows.map((r) => {
      const isPermanent = r.technicalCardId
        ? (permanentCards.get(r.technicalCardId) ?? false)
        : false;
      const meta = r.technicalCardId ? cardMeta.get(r.technicalCardId) : undefined;
      return {
        id: r.id,
        technicalCardId: r.technicalCardId,
        cardCode: meta?.cardCode ?? null,
        categoryCode: r.technicalCardId ? (categoryCodes.get(r.technicalCardId) ?? null) : null,
        categoryNameAr: meta?.categoryNameAr ?? null,
        audience: meta?.audience ?? null,
        titleAr: r.titleAr,
        classIds: r.classIds,
        plannedStart: r.plannedStart,
        plannedEnd: r.plannedEnd,
        status: r.status,
        statusReason: r.statusReason,
        startedAt: r.startedAt?.toISOString() ?? null,
        doneAt: r.doneAt?.toISOString() ?? null,
        overdue: isPermanent ? false : isOverdue(r, now),
        isPermanent,
        runMonth: r.technicalCardId ? (cardSchedule.get(r.technicalCardId)?.runMonth ?? null) : null,
        runWeek: r.technicalCardId ? (cardSchedule.get(r.technicalCardId)?.runWeek ?? null) : null,
        progress: snapProgress.get(r.id) ?? {
          done: 0,
          total: r.technicalCardId ? (totals.get(r.technicalCardId) ?? 0) : 0,
        },
      };
    });
  }
}
