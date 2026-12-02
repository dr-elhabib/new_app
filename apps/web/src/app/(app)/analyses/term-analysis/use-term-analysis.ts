'use client';

import { useCallback, useEffect, useState } from 'react';
import type { TermAnalysisResponse, TermKey } from '@oriachad/shared';
import { analysesService } from '@/services/analyses.service';

export type ActionMessage = { type: 'ok' | 'err'; text: string } | null;

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/**
 * Server state of the term-analysis page for one term: the response, loading and
 * error, and the actions that change it. A newer term's response never gets
 * overwritten by a slower, older one.
 */
export function useTermAnalysis(term: TermKey) {
  const [data, setData] = useState<TermAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<ActionMessage>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    analysesService
      .termAnalysis(term)
      .then((res) => active && setData(res))
      .catch((err: unknown) => {
        if (!active) return;
        setData(null);
        setError(errorText(err, 'تعذر تحميل تحليل النتائج.'));
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [term, version]);

  /** Runs an action, reports its outcome, and reloads when it changed the saved copy. */
  const run = useCallback(async (action: () => Promise<string>, reload: boolean) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ type: 'ok', text: await action() });
      if (reload) setVersion((v) => v + 1);
    } catch (err: unknown) {
      setMessage({ type: 'err', text: errorText(err, 'تعذر تنفيذ العملية.') });
    } finally {
      setBusy(false);
    }
  }, []);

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

  return { data, loading, error, busy, message, dismissMessage: () => setMessage(null), save, acceptGroup, planInterview };
}
