'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  ProgramItemView,
  SchoolTermView,
  SchoolYearDto,
  UpdateProgramItemInput,
} from '@oriachad/shared';
import { getSelectedYearId, useSession } from '@/lib/session';
import { programService } from '@/services/program.service';
import { schoolYearsService } from '@/services/school-years.service';

export interface YearProgramMessage {
  type: 'ok' | 'err';
  text: string;
}

export function useYearProgram(search: string) {
  const { session } = useSession();
  const yearId = getSelectedYearId() ?? session?.currentYearId ?? null;

  const [year, setYear] = useState<SchoolYearDto | null>(null);
  const [terms, setTerms] = useState<SchoolTermView[]>([]);
  const [holidays, setHolidays] = useState<Array<{ startsOn: string; endsOn: string }>>([]);
  const [items, setItems] = useState<ProgramItemView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<YearProgramMessage | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState(search);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await programService.yearItems({ q: debouncedSearch });
      setItems(next);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'فشل التحميل.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    programService
      .yearItems({ q: debouncedSearch })
      .then((next) => {
        if (!cancelled) setItems(next);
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
  }, [debouncedSearch]);

  useEffect(() => {
    if (!yearId) return;
    let cancelled = false;
    schoolYearsService
      .listPublished()
      .then((ys) => {
        if (!cancelled) setYear(ys.find((y) => y.id === yearId) ?? null);
      })
      .catch(() => undefined);
    schoolYearsService
      .calendar(yearId)
      .then((c) => {
        if (!cancelled) {
          setHolidays(c.holidays);
          setTerms(c.terms);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [yearId]);

  const build = useCallback(
    async (cardIds?: number[], removeCardIds?: number[]): Promise<boolean> => {
      try {
        const r = await programService.buildYear(
          cardIds || removeCardIds ? { cardIds, removeCardIds } : undefined,
        );
        const parts: string[] = [];
        if (r.created > 0) parts.push(`أُضيفت ${r.created} بطاقة`);
        if (r.removed && r.removed > 0) parts.push(`أُزيلت ${r.removed} بطاقة`);
        if (parts.length === 0) parts.push(`لم تطرأ تغييرات (${r.skipped} مكررة)`);
        setMsg({ type: 'ok', text: `${parts.join(' و')} في البرنامج السنوي.` });
        await load();
        return true;
      } catch (e: unknown) {
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل البناء.' });
        return false;
      }
    },
    [load],
  );

  const remove = useCallback(
    async (id: number): Promise<boolean> => {
      try {
        await programService.removeYearItem(id);
        setItems((prev) => prev.filter((i) => i.id !== id));
        setMsg({ type: 'ok', text: 'تمت إزالة النشاط من البرنامج السنوي.' });
        return true;
      } catch (e: unknown) {
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّرت الإزالة.' });
        return false;
      }
    },
    [],
  );

  const patch = useCallback(
    async (id: number, body: UpdateProgramItemInput) => {
      try {
        const updated = await programService.updateYearItem(id, body);
        setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      } catch (e: unknown) {
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل الحفظ.' });
        await load();
      }
    },
    [load],
  );

  return {
    year,
    terms,
    holidays,
    items,
    loading,
    error,
    msg,
    clearMsg: () => setMsg(null),
    reload: load,
    build,
    patch,
    remove,
  };
}
