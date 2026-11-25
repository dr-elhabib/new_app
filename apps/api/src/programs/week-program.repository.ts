import { Inject, Injectable } from '@nestjs/common';
import {
  type Period,
  type SchoolSlot,
  type TaskStatus,
  type WeekSlotView,
} from '@oriachad/shared';
import { and, eq, gte, inArray, isNull, lte } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { classes, holidays, programItems, schoolYears, weekSlots } from '../db/schema/index';

export type WeekSlotRow = typeof weekSlots.$inferSelect;

export interface WeekSlotInsert {
  day: number;
  period: number;
  programItemId: number | null;
  classId: number | null;
  titleAr: string;
  note: string | null;
  isCustom: boolean;
}

@Injectable()
export class WeekProgramRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async listSlotsView(
    executor: Database,
    scope: OwnerScope,
    week: number,
  ): Promise<WeekSlotView[]> {
    const rows = await executor
      .select({
        slot: weekSlots,
        programItemStatus: programItems.status,
      })
      .from(weekSlots)
      .leftJoin(
        programItems,
        and(eq(weekSlots.programItemId, programItems.id), ownedBy(programItems, scope)),
      )
      .where(and(ownedBy(weekSlots, scope), eq(weekSlots.week, week)))
      .orderBy(weekSlots.day, weekSlots.period);

    return rows.map(({ slot, programItemStatus }) =>
      toWeekSlotView(slot, (programItemStatus as TaskStatus | null) ?? null),
    );
  }

  listRawSlots(executor: Database, scope: OwnerScope, week: number): Promise<WeekSlotRow[]> {
    return executor
      .select()
      .from(weekSlots)
      .where(and(ownedBy(weekSlots, scope), eq(weekSlots.week, week)))
      .orderBy(weekSlots.day, weekSlots.period);
  }

  async findSlot(
    executor: Database,
    scope: OwnerScope,
    week: number,
    day: number,
    period: number,
  ): Promise<WeekSlotRow | undefined> {
    const [row] = await executor
      .select()
      .from(weekSlots)
      .where(
        and(
          ownedBy(weekSlots, scope),
          eq(weekSlots.week, week),
          eq(weekSlots.day, day),
          eq(weekSlots.period, period),
        ),
      );
    return row;
  }

  async insertSlots(
    executor: Database,
    scope: OwnerScope,
    week: number,
    items: WeekSlotInsert[],
  ): Promise<void> {
    if (items.length === 0) return;
    await executor
      .insert(weekSlots)
      .values(
        items.map((item) => ({
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          week,
          day: item.day,
          period: item.period,
          programItemId: item.programItemId,
          classId: item.classId,
          titleAr: item.titleAr,
          note: item.note,
          isCustom: item.isCustom,
        })),
      )
      .onConflictDoNothing();
  }

  async moveSlot(
    executor: Database,
    scope: OwnerScope,
    id: number,
    day: number,
    period: number,
  ): Promise<WeekSlotView | null> {
    const [row] = await executor
      .update(weekSlots)
      .set({ day, period })
      .where(and(eq(weekSlots.id, id), ownedBy(weekSlots, scope)))
      .returning();
    return row ? toWeekSlotView(row, null) : null;
  }

  async upsertSlot(
    executor: Database,
    scope: OwnerScope,
    week: number,
    day: number,
    period: number,
    targetId: number | null,
    values: Omit<WeekSlotInsert, 'day' | 'period'>,
  ): Promise<WeekSlotView> {
    const [row] = targetId
      ? await executor
          .update(weekSlots)
          .set(values)
          .where(and(eq(weekSlots.id, targetId), ownedBy(weekSlots, scope)))
          .returning()
      : await executor
          .insert(weekSlots)
          .values({
            adviserId: scope.adviserId,
            schoolYearId: scope.yearId,
            week,
            day,
            period,
            ...values,
          })
          .returning();
    return toWeekSlotView(row!, null);
  }

  async deleteSlot(executor: Database, scope: OwnerScope, id: number): Promise<void> {
    await executor.delete(weekSlots).where(and(eq(weekSlots.id, id), ownedBy(weekSlots, scope)));
  }

  async getYearAndHolidays(executor: Executor, scope: OwnerScope) {
    const [year] = await executor
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId));
    if (!year) return null;
    const yearHolidays = await executor
      .select({ startsOn: holidays.startsOn, endsOn: holidays.endsOn })
      .from(holidays)
      .where(eq(holidays.schoolYearId, scope.yearId));
    return { startsOn: year.startsOn, yearHolidays };
  }

  listOpenItemsInRange(
    executor: Database,
    scope: OwnerScope,
    weekStart: string,
    weekEnd: string,
  ) {
    return executor
      .select()
      .from(programItems)
      .where(
        and(
          ownedBy(programItems, scope),
          isNull(programItems.archivedAt),
          inArray(programItems.status, ['PLANNED', 'IN_PROGRESS']),
          lte(programItems.plannedStart, weekEnd),
          gte(programItems.plannedEnd, weekStart),
        ),
      )
      .orderBy(programItems.plannedStart, programItems.id);
  }

  async listClassBreakSlots(
    executor: Database,
    scope: OwnerScope,
    classIds: number[],
  ): Promise<Map<number, SchoolSlot[]>> {
    if (classIds.length === 0) return new Map();
    const rows = await executor
      .select({ id: classes.id, breakSlots: classes.breakSlots })
      .from(classes)
      .where(and(ownedBy(classes, scope), inArray(classes.id, classIds)));
    return new Map(
      rows.map((c) => [
        c.id,
        (c.breakSlots ?? []) as Array<{ day: SchoolSlot['day']; period: Period }>,
      ]),
    );
  }

  async findOwnedProgramItemTitle(
    executor: Database,
    scope: OwnerScope,
    programItemId: number,
  ): Promise<string | null> {
    const [item] = await executor
      .select({ titleAr: programItems.titleAr })
      .from(programItems)
      .where(and(eq(programItems.id, programItemId), ownedBy(programItems, scope)));
    return item?.titleAr ?? null;
  }
}

export function toWeekSlotView(
  s: WeekSlotRow,
  programItemStatus: TaskStatus | null,
): WeekSlotView {
  return {
    id: s.id,
    day: s.day,
    period: s.period,
    programItemId: s.programItemId,
    programItemStatus,
    classId: s.classId,
    titleAr: s.titleAr,
    note: s.note,
    isCustom: s.isCustom,
  };
}
