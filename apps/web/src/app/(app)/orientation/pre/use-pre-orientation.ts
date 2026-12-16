'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  calculatePreOrientation,
  type OrientationOverridePhase,
  type OrientationStation,
  type PreOrientationOverridesResponse,
  type PreOrientationSettingsBody,
  type PreOrientationWorkspaceResponse,
} from '@oriachad/shared';
import { downloadBlob } from '@/lib/print-pdf';
import { preOrientationService } from '@/services/pre-orientation.service';

export type ActionMessage = { type: 'ok' | 'err'; text: string } | null;

export interface OverrideRequest {
  studentId: number;
  phase: OrientationOverridePhase;
  optionId: number | null;
  reasonAr: string;
}

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/**
 * Applies an override change to the loaded workspace: the new draft version, the overrides,
 * and the result recomputed in the browser from the frozen inputs (the same pure engine the server runs).
 */
function withOverrides(
  data: PreOrientationWorkspaceResponse,
  res: PreOrientationOverridesResponse,
): PreOrientationWorkspaceResponse {
  if (!data.draft) return data;
  const inputs = {
    ...data.draft.inputs,
    overrides: res.overrides.map((o) => ({
      studentId: o.studentId,
      phase: o.phase,
      optionId: o.optionId,
      reasonAr: o.reasonAr,
    })),
  };
  return {
    ...data,
    overrides: res.overrides,
    draft: { ...data.draft, version: res.draftVersion, inputs, result: calculatePreOrientation(inputs) },
  };
}

/** Server state of the pre-orientation workspace for one station. Nothing is computed until «توليد». */
export function usePreOrientation(station: OrientationStation) {
  const [data, setData] = useState<PreOrientationWorkspaceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<ActionMessage>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const reqId = ++requestIdRef.current;
    setData(null);
    setError(null);
    setMessage(null);
    setLoading(true);
    preOrientationService
      .getWorkspace(station)
      .then((res) => {
        if (requestIdRef.current === reqId) setData(res);
      })
      .catch((err: unknown) => {
        if (requestIdRef.current === reqId) setError(errorText(err, 'تعذر تحميل التوجيه المسبق.'));
      })
      .finally(() => {
        if (requestIdRef.current === reqId) setLoading(false);
      });
  }, [station]);

  /** Runs an action and reports its outcome; a newer station's data is never overwritten. */
  const run = useCallback(
    async (action: () => Promise<{ next?: PreOrientationWorkspaceResponse; text: string }>) => {
      const reqId = requestIdRef.current;
      setBusy(true);
      setMessage(null);
      try {
        const { next, text } = await action();
        if (requestIdRef.current !== reqId) return;
        if (next) setData(next);
        setMessage({ type: 'ok', text });
      } catch (err: unknown) {
        if (requestIdRef.current === reqId) setMessage({ type: 'err', text: errorText(err, 'تعذر تنفيذ العملية.') });
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const generate = useCallback(
    (force: boolean) =>
      run(async () => ({
        next: await preOrientationService.generate({ station, force, version: data?.draft?.version }),
        text: 'تم توليد المسودة.',
      })),
    [run, station, data?.draft?.version],
  );

  const saveSettings = useCallback(
    (body: PreOrientationSettingsBody) =>
      run(async () => {
        if (!data) throw new Error('لم تُحمّل الإعدادات بعد.');
        const settings = await preOrientationService.saveSettings({
          body,
          version: data.settings.version > 0 ? data.settings.version : undefined,
        });
        const next = await preOrientationService.getWorkspace(station);
        return { next: { ...next, settings }, text: 'تم حفظ الإعدادات.' };
      }),
    [run, data, station],
  );

  const upsertOverride = useCallback(
    async (req: OverrideRequest): Promise<void> => {
      if (!data?.draft) throw new Error('لا توجد مسودة.');
      const res = await preOrientationService.upsertOverride({ ...req, station, version: data.draft.version });
      setData((prev) => (prev ? withOverrides(prev, res) : prev));
      setMessage({ type: 'ok', text: 'تم حفظ التعديل.' });
    },
    [data, station],
  );

  const deleteOverride = useCallback(
    (overrideId: number) =>
      run(async () => {
        if (!data?.draft) throw new Error('لا توجد مسودة.');
        const res = await preOrientationService.deleteOverride(overrideId, data.draft.version);
        return { next: withOverrides(data, res), text: 'تم حذف التعديل.' };
      }),
    [run, data],
  );

  const finalize = useCallback(
    () =>
      run(async () => {
        if (!data?.draft) throw new Error('لا توجد مسودة.');
        return {
          next: await preOrientationService.finalize({ station, version: data.draft.version }),
          text: 'تم اعتماد النتيجة.',
        };
      }),
    [run, data, station],
  );

  const reopen = useCallback(
    () =>
      run(async () => {
        if (!data?.draft) throw new Error('لا توجد مسودة.');
        return {
          next: await preOrientationService.reopen({ station, version: data.draft.version }),
          text: 'أُعيد فتح المسودة.',
        };
      }),
    [run, data, station],
  );

  const acceptGroup = useCallback(
    (ruleId: number) =>
      run(async () => {
        const group = await preOrientationService.acceptGroup({ station, ruleId });
        setData((prev) =>
          prev
            ? { ...prev, createdGroups: { ...(prev.createdGroups ?? {}), [String(ruleId)]: group.id } }
            : prev,
        );
        return { text: `تم إنشاء الفوج «${group.nameAr}».` };
      }),
    [run, station],
  );

  const planInterview = useCallback(
    (ruleId: number, studentId: number) =>
      run(async () => {
        await preOrientationService.planInterview({ station, ruleId, studentId, clientSubmissionId: crypto.randomUUID() });
        return { text: 'تمت برمجة المقابلة.' };
      }),
    [run, station],
  );

  const downloadMinutes = useCallback(
    () =>
      run(async () => {
        downloadBlob(await preOrientationService.downloadMinutes(station), `pre-orientation-${station}.pdf`);
        return { text: 'تم تنزيل المحضر.' };
      }),
    [run, station],
  );

  return {
    data,
    loading,
    error,
    busy,
    message,
    dismissMessage: () => setMessage(null),
    generate,
    saveSettings,
    upsertOverride,
    deleteOverride,
    finalize,
    reopen,
    acceptGroup,
    planInterview,
    downloadMinutes,
  };
}
