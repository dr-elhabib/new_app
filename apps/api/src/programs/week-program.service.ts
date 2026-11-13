import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type AutoFillReport,
  autoFill,
  ErrorCode,
  isHoliday,
  PERIOD_TIMES,
  type Period,
  type PutWeekSlotInput,
  type SchoolDay,
  type SchoolSlot,
  toIcs,
  type WeekSlotView,
  type WeekView,
  weekDates,
} from '@oriachad/shared';
import { and, eq, gte, inArray, isNull, lte } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { classes, holidays, programItems, schoolYears, weekSlots } from '../db/schema/index';
import { assertClassesOwned } from '../access/owned-ids';

type SlotRow = typeof weekSlots.$inferSelect;

@Injectable()
export class WeekProgramService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async get(scope: OwnerScope, week: number): Promise<WeekView> {
    const { dates, yearHolidays } = await this.calendar(scope, week);
    const rows = await this.slots(scope, week);
    return {
      week,
      dates,
      holidayDays: dates.map((d) => isHoliday(d, yearHolidays)),
      slots: rows.map(toView),
    };
  }

  /** Fills free cells with this week's open items; never touches existing cells. */
  async autoFill(scope: OwnerScope, week: number): Promise<AutoFillReport> {
    const { dates, yearHolidays } = await this.calendar(scope, week);
    const existing = await this.slots(scope, week);
    const alreadyPlaced = new Set(existing.map((s) => s.programItemId).filter((x) => x !== null));

    const items = (
      await this.db
        .select()
        .from(programItems)
        .where(
          and(
            ownedBy(programItems, scope),
            isNull(programItems.archivedAt),
            inArray(programItems.status, ['PLANNED', 'IN_PROGRESS']),
            lte(programItems.plannedStart, dates[4]!),
            gte(programItems.plannedEnd, dates[0]!),
          ),
        )
        .orderBy(programItems.plannedStart, programItems.id)
    ).filter((i) => !alreadyPlaced.has(i.id));

    const classIds = [...new Set(items.flatMap((i) => i.classIds))];
    const classRows = classIds.length
      ? await this.db
          .select({ id: classes.id, breakSlots: classes.breakSlots })
          .from(classes)
          .where(and(ownedBy(classes, scope), inArray(classes.id, classIds)))
      : [];
    const breaks = new Map(classRows.map((c) => [c.id, (c.breakSlots ?? []) as SchoolSlot[]]));

    const { placed, unplaced } = autoFill({
      week,
      dates,
      holidays: yearHolidays,
      items: items.map((i) => ({ id: i.id, titleAr: i.titleAr, classIds: i.classIds })),
      breaks,
      taken: existing.map((s) => ({ day: s.day as SchoolDay, period: s.period as Period })),
    });

    const titles = new Map(items.map((i) => [i.id, i.titleAr]));
    if (placed.length > 0) {
      await this.db
        .insert(weekSlots)
        .values(
          placed.map((p) => ({
            adviserId: scope.adviserId,
            schoolYearId: scope.yearId,
            week,
            day: p.day,
            period: p.period,
            programItemId: p.programItemId,
            classId: p.classId,
            titleAr: titles.get(p.programItemId)!,
          })),
        )
        .onConflictDoNothing();
    }
    return {
      placed: placed.length,
      unplaced: unplaced.map((id) => ({ programItemId: id, titleAr: titles.get(id)! })),
    };
  }

  async put(
    scope: OwnerScope,
    week: number,
    day: number,
    period: number,
    input: PutWeekSlotInput,
  ): Promise<WeekSlotView> {
    assertCell(day, period);
    await assertClassesOwned(this.db, scope.adviserId, [input.classId]);
    const target = await this.find(scope, week, day, period);

    if (input.moveFrom) {
      const from = await this.find(scope, week, input.moveFrom.day, input.moveFrom.period);
      if (!from) throw new AppError(ErrorCode.NOT_FOUND);
      if (target && target.id !== from.id) throw new AppError(ErrorCode.CONFLICT);
      const [row] = await this.db
        .update(weekSlots)
        .set({ day, period })
        .where(eq(weekSlots.id, from.id))
        .returning();
      return toView(row!);
    }

    let titleAr = input.titleAr;
    if (input.programItemId) {
      const [item] = await this.db
        .select({ titleAr: programItems.titleAr })
        .from(programItems)
        .where(and(eq(programItems.id, input.programItemId), ownedBy(programItems, scope)));
      if (!item) throw new AppError(ErrorCode.NOT_FOUND);
      titleAr ??= item.titleAr;
    }
    const values = {
      programItemId: input.programItemId ?? null,
      classId: input.classId ?? null,
      titleAr: titleAr!,
      note: input.note ?? null,
      isCustom: !input.programItemId,
    };
    const [row] = target
      ? await this.db.update(weekSlots).set(values).where(eq(weekSlots.id, target.id)).returning()
      : await this.db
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
    return toView(row!);
  }

  async remove(scope: OwnerScope, week: number, day: number, period: number): Promise<void> {
    const slot = await this.find(scope, week, day, period);
    if (!slot) throw new AppError(ErrorCode.NOT_FOUND);
    await this.db.delete(weekSlots).where(eq(weekSlots.id, slot.id));
  }

  async ics(scope: OwnerScope, week: number): Promise<string> {
    const { dates } = await this.calendar(scope, week);
    const rows = await this.slots(scope, week);
    return toIcs(
      rows.map((s) => {
        const times = PERIOD_TIMES[s.period as Period];
        return {
          uid: `slot-${s.id}@oriachad`,
          date: dates[s.day]!,
          start: times.start,
          end: times.end,
          summary: s.titleAr,
          description: s.note ?? undefined,
        };
      }),
    );
  }

  private async calendar(scope: OwnerScope, week: number) {
    if (!Number.isInteger(week) || week < 1 || week > 53) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'week' });
    }
    const [year] = await this.db
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId));
    if (!year) throw new AppError(ErrorCode.NOT_FOUND);
    const yearHolidays = await this.db
      .select({ startsOn: holidays.startsOn, endsOn: holidays.endsOn })
      .from(holidays)
      .where(eq(holidays.schoolYearId, scope.yearId));
    return { dates: weekDates(week, year.startsOn), yearHolidays };
  }

  private slots(scope: OwnerScope, week: number): Promise<SlotRow[]> {
    return this.db
      .select()
      .from(weekSlots)
      .where(and(ownedBy(weekSlots, scope), eq(weekSlots.week, week)))
      .orderBy(weekSlots.day, weekSlots.period);
  }

  private async find(scope: OwnerScope, week: number, day: number, period: number) {
    const [row] = await this.db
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
}

function assertCell(day: number, period: number): void {
  if (!(day >= 0 && day <= 4)) throw new AppError(ErrorCode.VALIDATION, { field: 'day' });
  if (!(period >= 1 && period <= 8)) throw new AppError(ErrorCode.VALIDATION, { field: 'period' });
}

function toView(s: SlotRow): WeekSlotView {
  return {
    id: s.id,
    day: s.day,
    period: s.period,
    programItemId: s.programItemId,
    classId: s.classId,
    titleAr: s.titleAr,
    note: s.note,
    isCustom: s.isCustom,
  };
}
