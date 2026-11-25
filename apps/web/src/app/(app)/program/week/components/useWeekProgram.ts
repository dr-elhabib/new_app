'use client';

import { useCallback, useEffect, useState } from 'react';
import { schoolWeekOf, todayInAlgiers, type WeekView } from '@oriachad/shared';
import { getSelectedYearId, useSession } from '@/lib/session';
import { programService } from '@/services/program.service';
import { schoolYearsService } from '@/services/school-years.service';
import { tasksService } from '@/services/tasks.service';

export interface WeekProgramMessage {
  type: 'ok' | 'err';
  text: string;
}

export function useWeekProgram() {
  const { session } = useSession();
  const yearId = getSelectedYearId() ?? session?.currentYearId ?? null;
  const [week, setWeek] = useState<number | null>(null);
  const [data, setData] = useState<WeekView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<WeekProgramMessage | null>(null);

  // Start on the school week that contains today.
  useEffect(() => {
    if (!yearId || week !== null) return;
    let cancelled = false;
    schoolYearsService
      .listPublished()
      .then((ys) => {
        if (cancelled) return;
        const y = ys.find((x) => x.id === yearId);
        setWeek(y ? Math.max(1, schoolWeekOf(todayInAlgiers(), y.startsOn)) : 1);
      })
      .catch(() => {
        if (!cancelled) setWeek(1);
      });
    return () => {
      cancelled = true;
    };
  }, [yearId, week]);

  const load = useCallback(async () => {
    if (week === null) return;
    setLoading(true);
    setError(null);
    try {
      const next = await programService.week(week);
      setData(next);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'فشل التحميل.');
    } finally {
      setLoading(false);
    }
  }, [week]);

  useEffect(() => {
    if (week === null) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    programService
      .week(week)
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'فشل التحميل.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [week]);

  /** Run one slot operation on the current week, then reload; reports failures in the banner. */
  const act = useCallback(
    async (op: (currentWeek: number) => Promise<unknown>) => {
      if (week === null) return false;
      try {
        await op(week);
        await load();
        return true;
      } catch (e: unknown) {
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّرت العملية.' });
        return false;
      }
    },
    [week, load],
  );

  const autoFill = useCallback(async () => {
    if (week === null) return;
    try {
      const r = await programService.autoFillWeek(week);
      setMsg({
        type: r.unplaced.length ? 'err' : 'ok',
        text:
          `وُضعت ${r.placed} حصة.` +
          (r.unplaced.length
            ? ` لم يجد مكانًا: ${r.unplaced.map((u) => u.titleAr).join('، ')}`
            : ''),
      });
      await load();
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل الملء التلقائي.' });
    }
  }, [week, load]);

  const copyPrevious = useCallback(async () => {
    if (week === null || week <= 1) return;
    try {
      const r = await programService.copyPreviousWeek(week);
      setMsg({
        type: 'ok',
        text: `نُسخت ${r.copied} حصة من الأسبوع السابق${r.skipped ? ` (تخطي ${r.skipped})` : ''}.`,
      });
      await load();
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل نسخ الأسبوع السابق.' });
    }
  }, [week, load]);

  const markTaskDone = useCallback(
    async (programItemId: number) => {
      try {
        const task = await tasksService.get(programItemId);
        if (task.status === 'PLANNED' || task.status === 'PAUSED') {
          await tasksService.start(programItemId);
        }
        await tasksService.complete(programItemId, {
          doneOn: todayInAlgiers(),
          feedback: 'تم الإنجاز من البرنامج الأسبوعي',
        });
        setMsg({ type: 'ok', text: `تم تأكيد إنجاز «${task.titleAr}».` });
        await load();
      } catch (e: unknown) {
        setMsg({
          type: 'err',
          text:
            e instanceof Error
              ? e.message
              : 'تعذّر إنهاء المهمة مباشرة؛ افتح صفحة المهمة لإكمال خطواتها.',
        });
      }
    },
    [load],
  );

  return {
    week,
    setWeek,
    data,
    loading,
    error,
    msg,
    setMsg,
    clearMsg: () => setMsg(null),
    reload: load,
    act,
    autoFill,
    copyPrevious,
    markTaskDone,
  };
}
