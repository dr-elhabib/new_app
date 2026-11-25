import { Injectable } from '@nestjs/common';
import {
  AppError,
  type AutoFillReport,
  autoFill,
  type CopyWeekReport,
  ErrorCode,
  isHoliday,
  PERIOD_TIMES,
  type Period,
  type PutWeekSlotInput,
  type SchoolDay,
  toIcs,
  type WeekSlotView,
  type WeekView,
  weekDates,
} from '@oriachad/shared';
import { assertClassesOwned } from '../access/owned-ids';
import type { OwnerScope } from '../access/scope';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { WeekProgramRepository } from './week-program.repository';

@Injectable()
export class WeekProgramService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: WeekProgramRepository,
  ) {}

  async get(scope: OwnerScope, week: number): Promise<WeekView> {
    const { dates, yearHolidays } = await this.calendar(this.repo.executor, scope, week);
    const slots = await this.repo.listSlotsView(this.repo.executor, scope, week);
    return {
      week,
      dates,
      holidayDays: dates.map((d) => isHoliday(d, yearHolidays)),
      slots,
    };
  }

  /** Fills free cells with this week's open items; never touches existing cells. */
  async autoFill(scope: OwnerScope, week: number): Promise<AutoFillReport> {
    const { dates, yearHolidays } = await this.calendar(this.repo.executor, scope, week);
    const existing = await this.repo.listRawSlots(this.repo.executor, scope, week);
    const alreadyPlaced = new Set(existing.map((s) => s.programItemId).filter((x) => x !== null));

    const items = (
      await this.repo.listOpenItemsInRange(this.repo.executor, scope, dates[0]!, dates[4]!)
    ).filter((i) => !alreadyPlaced.has(i.id));

    const classIds = [...new Set(items.flatMap((i) => i.classIds))];
    const breaks = await this.repo.listClassBreakSlots(this.repo.executor, scope, classIds);

    const { placed, unplaced } = autoFill({
      week,
      dates,
      holidays: yearHolidays,
      items: items.map((i) => ({ id: i.id, titleAr: i.titleAr, classIds: i.classIds })),
      breaks,
      taken: existing.map((s) => ({ day: s.day as SchoolDay, period: s.period as Period })),
    });

    const titles = new Map(items.map((i) => [i.id, i.titleAr]));
    await this.repo.insertSlots(
      this.repo.executor,
      scope,
      week,
      placed.map((p) => ({
        day: p.day,
        period: p.period,
        programItemId: p.programItemId,
        classId: p.classId,
        titleAr: titles.get(p.programItemId)!,
        note: null,
        isCustom: false,
      })),
    );

    return {
      placed: placed.length,
      unplaced: unplaced.map((id) => ({ programItemId: id, titleAr: titles.get(id)! })),
    };
  }

  /** Copies slots from `week - 1` into `week`, skipping holidays and already-occupied cells. */
  async copyPrevious(scope: OwnerScope, week: number): Promise<CopyWeekReport> {
    if (!Number.isInteger(week) || week <= 1 || week > 53) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'week' });
    }
    return this.uow.execute(async (tx) => {
      const { dates, yearHolidays } = await this.calendar(tx, scope, week);
      const holidayDays = new Set(
        dates.map((d, idx) => (isHoliday(d, yearHolidays) ? idx : -1)).filter((d) => d >= 0),
      );
      const prevSlots = await this.repo.listRawSlots(tx, scope, week - 1);
      const existing = await this.repo.listRawSlots(tx, scope, week);
      const taken = new Set(existing.map((s) => `${s.day}:${s.period}`));

      const toInsert = prevSlots.filter(
        (s) => !holidayDays.has(s.day) && !taken.has(`${s.day}:${s.period}`),
      );
      await this.repo.insertSlots(
        tx,
        scope,
        week,
        toInsert.map((s) => ({
          day: s.day,
          period: s.period,
          programItemId: s.programItemId,
          classId: s.classId,
          titleAr: s.titleAr,
          note: s.note,
          isCustom: s.isCustom,
        })),
      );
      return { copied: toInsert.length, skipped: prevSlots.length - toInsert.length };
    });
  }

  async put(
    scope: OwnerScope,
    week: number,
    day: number,
    period: number,
    input: PutWeekSlotInput,
  ): Promise<WeekSlotView> {
    assertCell(day, period);
    await assertClassesOwned(this.repo.executor, scope.adviserId, [input.classId]);
    const target = await this.repo.findSlot(this.repo.executor, scope, week, day, period);

    if (input.moveFrom) {
      const from = await this.repo.findSlot(
        this.repo.executor,
        scope,
        week,
        input.moveFrom.day,
        input.moveFrom.period,
      );
      if (!from) throw new AppError(ErrorCode.NOT_FOUND);
      if (target && target.id !== from.id) throw new AppError(ErrorCode.CONFLICT);
      const moved = await this.repo.moveSlot(this.repo.executor, scope, from.id, day, period);
      if (!moved) throw new AppError(ErrorCode.NOT_FOUND);
      return moved;
    }

    let titleAr = input.titleAr;
    if (input.programItemId) {
      const itemTitle = await this.repo.findOwnedProgramItemTitle(
        this.repo.executor,
        scope,
        input.programItemId,
      );
      if (!itemTitle) throw new AppError(ErrorCode.NOT_FOUND);
      titleAr ??= itemTitle;
    }

    return this.repo.upsertSlot(this.repo.executor, scope, week, day, period, target?.id ?? null, {
      programItemId: input.programItemId ?? null,
      classId: input.classId ?? null,
      titleAr: titleAr!,
      note: input.note ?? null,
      isCustom: !input.programItemId,
    });
  }

  async remove(scope: OwnerScope, week: number, day: number, period: number): Promise<void> {
    const slot = await this.repo.findSlot(this.repo.executor, scope, week, day, period);
    if (!slot) throw new AppError(ErrorCode.NOT_FOUND);
    await this.repo.deleteSlot(this.repo.executor, scope, slot.id);
  }

  async ics(scope: OwnerScope, week: number): Promise<string> {
    const { dates } = await this.calendar(this.repo.executor, scope, week);
    const rows = await this.repo.listRawSlots(this.repo.executor, scope, week);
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

  private async calendar(executor: Executor, scope: OwnerScope, week: number) {
    if (!Number.isInteger(week) || week < 1 || week > 53) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'week' });
    }
    const info = await this.repo.getYearAndHolidays(executor, scope);
    if (!info) throw new AppError(ErrorCode.NOT_FOUND);
    return { dates: weekDates(week, info.startsOn), yearHolidays: info.yearHolidays };
  }
}

function assertCell(day: number, period: number): void {
  if (!(day >= 0 && day <= 4)) throw new AppError(ErrorCode.VALIDATION, { field: 'day' });
  if (!(period >= 1 && period <= 8)) throw new AppError(ErrorCode.VALIDATION, { field: 'period' });
}
