'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { TermAnalysisResponse, TermKey } from '@oriachad/shared';
import { analysesService } from '@/services/analyses.service';

export type ActionMessage = { type: 'ok' | 'err'; text: string } | null;

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/**
 * Server state of the term-analysis page for one term: readiness loads on mount
 * (`run=false`), while the full calculation runs only on demand via `analyze()` (`run=true`).
 * A newer term's response never gets overwritten by a slower, older one.
 */
export function useTermAnalysis(term: TermKey) {
  const [data, setData] = useState<TermAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<ActionMessage>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const reqId = ++requestIdRef.current;
    setData(null);
    setError(null);
    setMessage(null);
    setRunning(false);
    setLoading(true);
    analysesService
      .termAnalysis(term, false)
      .then((res) => {
        if (requestIdRef.current === reqId) setData(res);
      })
      .catch((err: unknown) => {
        if (requestIdRef.current !== reqId) return;
        setData(null);
        setError(errorText(err, 'تعذر تحميل تحليل النتائج.'));
      })
      .finally(() => {
        if (requestIdRef.current === reqId) setLoading(false);
      });
  }, [term]);

  const analyze = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setRunning(true);
    setError(null);
    try {
      const res = await analysesService.termAnalysis(term, true);
      if (requestIdRef.current === reqId) {
        setData(res);
      }
    } catch (err: unknown) {
      if (requestIdRef.current === reqId) {
        setError(errorText(err, 'تعذر تحميل تحليل النتائج.'));
      }
    } finally {
      if (requestIdRef.current === reqId) {
        setRunning(false);
      }
    }
  }, [term]);

  /** Runs an action, reports its outcome, and reloads when it changed the saved copy. */
  const run = useCallback(
    async (action: () => Promise<string>, reload: boolean) => {
      setBusy(true);
      setMessage(null);
      try {
        setMessage({ type: 'ok', text: await action() });
        if (reload) await analyze();
      } catch (err: unknown) {
        setMessage({ type: 'err', text: errorText(err, 'تعذر تنفيذ العملية.') });
      } finally {
        setBusy(false);
      }
    },
    [analyze],
  );

  const save = useCallback(
    () =>
      run(async () => {
        await analysesService.saveTermAnalysis({ term });
        return 'تم حفظ النتيجة.';
      }, true),
    [run, term],
  );

  const acceptGroup = useCallback(
    (ruleId: number) =>
      run(async () => {
        const group = await analysesService.termGroupFromRule({ term, ruleId });
        setData((prev) =>
          prev
            ? { ...prev, createdGroups: { ...(prev.createdGroups ?? {}), [String(ruleId)]: group.id } }
            : prev,
        );
        return `تم إنشاء الفوج «${group.nameAr}».`;
      }, false),
    [run, term],
  );

  const planInterview = useCallback(
    (ruleId: number, studentId: number) =>
      run(async () => {
        await analysesService.termInterviewFromRule({
          term,
          ruleId,
          studentId,
          clientSubmissionId: crypto.randomUUID(),
        });
        return 'تمت برمجة المقابلة.';
      }, false),
    [run, term],
  );

  const createFollowUp = useCallback(
    (ruleId: number, studentId: number) =>
      run(async () => {
        const row = await analysesService.termFollowUpFromRule({ term, ruleId, studentId });
        return `تم فتح بطاقة المتابعة «${row.titleAr}».`;
      }, false),
    [run, term],
  );

  const exportExcel = useCallback(
    () =>
      run(async () => {
        const blob = await analysesService.exportTermAnalysisXlsx(term);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `term-analysis-${term}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        return 'تم تصدير ملف Excel.';
      }, false),
    [run, term],
  );

  return {
    data,
    loading,
    running,
    error,
    busy,
    message,
    dismissMessage: () => setMessage(null),
    analyze,
    save,
    acceptGroup,
    planInterview,
    createFollowUp,
    exportExcel,
  };
}
