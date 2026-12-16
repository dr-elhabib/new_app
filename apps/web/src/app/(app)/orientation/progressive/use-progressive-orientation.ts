'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  OrientationStation,
  ProgressiveWorkspaceResponse,
} from '@oriachad/shared';
import { ApiClientError } from '@/lib/api';
import { progressiveOrientationService } from '@/services/progressive-orientation.service';

export type ProgressiveActionMessage = { type: 'ok' | 'err'; text: string } | null;

const errorText = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

export function useProgressiveOrientation(station: OrientationStation) {
  const [data, setData] = useState<ProgressiveWorkspaceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<ProgressiveActionMessage>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async (st: OrientationStation) => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await progressiveOrientationService.get(st);
      if (requestIdRef.current === reqId) setData(res);
    } catch (err: unknown) {
      if (requestIdRef.current === reqId) {
        setError(errorText(err, 'تعذر تحميل التوجيه التدريجي.'));
      }
    } finally {
      if (requestIdRef.current === reqId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setData(null);
    setMessage(null);
    void load(station);
  }, [station, load]);

  const run = useCallback(
    async (action: () => Promise<{ next?: ProgressiveWorkspaceResponse; text: string }>) => {
      const reqId = requestIdRef.current;
      setBusy(true);
      setMessage(null);
      try {
        const { next, text } = await action();
        if (requestIdRef.current !== reqId) return;
        if (next) setData(next);
        setMessage({ type: 'ok', text });
      } catch (err: unknown) {
        if (requestIdRef.current !== reqId) return;
        if (err instanceof ApiClientError && err.status === 409) {
          setMessage({ type: 'err', text: 'تم التحديث من نافذة أخرى' });
          void load(station);
        } else {
          setMessage({ type: 'err', text: errorText(err, 'تعذر تنفيذ العملية.') });
        }
      } finally {
        if (requestIdRef.current === reqId) setBusy(false);
      }
    },
    [load, station],
  );

  const generate = useCallback(
    (force = false) =>
      run(async () => ({
        next: await progressiveOrientationService.generate({
          station,
          force,
          version: data?.draft?.version,
        }),
        text: 'تم توليد نتائج التوجيه التدريجي بنجاح.',
      })),
    [data?.draft?.version, run, station],
  );

  const saveNote = useCallback(
    (studentId: number, noteAr: string) =>
      run(async () => {
        const version = data?.draft?.version;
        if (!version) throw new Error('لا توجد مسودة مفتوحة');
        const res = await progressiveOrientationService.saveNote({
          station,
          version,
          studentId,
          noteAr,
        });
        const next = data
          ? {
              ...data,
              notes: res.notes,
              draft: data.draft ? { ...data.draft, version: res.version } : null,
            }
          : undefined;
        return { next, text: 'تم حفظ الملاحظة.' };
      }),
    [data, run, station],
  );

  const finalize = useCallback(
    () =>
      run(async () => {
        const version = data?.draft?.version;
        if (!version) throw new Error('لا توجد مسودة مفتوحة');
        return {
          next: await progressiveOrientationService.finalize({ station, version }),
          text: 'تم اعتماد التوجيه التدريجي بنجاح.',
        };
      }),
    [data?.draft?.version, run, station],
  );

  const reopen = useCallback(
    () =>
      run(async () => {
        const version = data?.draft?.version;
        if (!version) throw new Error('لا توجد مسودة معتمدة');
        return {
          next: await progressiveOrientationService.reopen({ station, version }),
          text: 'تمت إعادة فتح المسودة.',
        };
      }),
    [data?.draft?.version, run, station],
  );

  const acceptGroup = useCallback(
    (ruleId: number) =>
      run(async () => {
        const group = await progressiveOrientationService.acceptGroup({ station, ruleId });
        setData((prev) =>
          prev
            ? { ...prev, createdGroups: { ...(prev.createdGroups ?? {}), [String(ruleId)]: group.id } }
            : prev,
        );
        return { text: `تم إنشاء الفوج الإرشادي «${group.nameAr}».` };
      }),
    [run, station],
  );

  const planInterview = useCallback(
    (ruleId: number, studentId: number) =>
      run(async () => {
        await progressiveOrientationService.planInterview({
          station,
          ruleId,
          studentId,
          clientSubmissionId: crypto.randomUUID(),
        });
        return {
          next: await progressiveOrientationService.get(station),
          text: 'تمت برمجة المقابلة.',
        };
      }),
    [run, station],
  );

  const openFollowUp = useCallback(
    (ruleId: number, studentId: number) =>
      run(async () => {
        await progressiveOrientationService.openFollowUp({
          station,
          ruleId,
          studentId,
          clientSubmissionId: crypto.randomUUID(),
        });
        return {
          next: await progressiveOrientationService.get(station),
          text: 'تم فتح المتابعة.',
        };
      }),
    [run, station],
  );

  const dismissMessage = useCallback(() => setMessage(null), []);

  return {
    data,
    loading,
    error,
    busy,
    message,
    dismissMessage,
    generate,
    saveNote,
    finalize,
    reopen,
    acceptGroup,
    planInterview,
    openFollowUp,
  };
}
