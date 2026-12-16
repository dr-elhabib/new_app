'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ErrorCode,
  type OrganizationOverride,
  type OrganizationOverrideDeleteQuery,
  type OrganizationResponse,
  type OrganizationSettingsRequest,
  type OrganizationStation,
} from '@oriachad/shared';
import { ApiClientError } from '@/lib/api';
import { downloadBlob } from '@/lib/print-pdf';
import { educationalOrganizationService } from '@/services/educational-organization.service';

export type ActionMessage = { type: 'ok' | 'err'; text: string } | null;

const errorText = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

function isConflictError(err: unknown): boolean {
  if (err instanceof ApiClientError) {
    return err.status === 409 || err.code === ErrorCode.CONFLICT;
  }
  if (err && typeof err === 'object' && 'status' in err) {
    return (err as { status?: number }).status === 409;
  }
  return false;
}

export function useEducationalOrganization(station: OrganizationStation) {
  const [data, setData] = useState<OrganizationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<ActionMessage>(null);
  const requestIdRef = useRef(0);
  const lastRunRef = useRef(false);

  const load = useCallback(
    async (run: boolean) => {
      const reqId = ++requestIdRef.current;
      lastRunRef.current = run;
      if (run) setRunning(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await educationalOrganizationService.get(station, run);
        if (requestIdRef.current === reqId) setData(res);
      } catch (err: unknown) {
        if (requestIdRef.current === reqId) {
          if (!run) setData(null);
          setError(errorText(err, 'تعذر تحميل التنظيم التربوي.'));
        }
      } finally {
        if (requestIdRef.current === reqId) {
          setLoading(false);
          setRunning(false);
        }
      }
    },
    [station],
  );

  useEffect(() => {
    setData(null);
    setMessage(null);
    void load(false);
  }, [load]);

  const analyze = useCallback(() => load(true), [load]);

  const runAction = useCallback(
    async (action: () => Promise<string>, reloadAfter: boolean) => {
      setBusy(true);
      setMessage(null);
      try {
        setMessage({ type: 'ok', text: await action() });
        if (reloadAfter) await load(lastRunRef.current);
      } catch (err: unknown) {
        setMessage({ type: 'err', text: errorText(err, 'تعذر تنفيذ العملية.') });
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const save = useCallback(
    () =>
      runAction(async () => {
        await educationalOrganizationService.save(station);
        return 'تم حفظ النتيجة.';
      }, true),
    [runAction, station],
  );

  const saveSettings = useCallback(
    async (body: OrganizationSettingsRequest, version?: number): Promise<boolean> => {
      setBusy(true);
      setMessage(null);
      try {
        await educationalOrganizationService.saveSettings({ body, version });
        setMessage({ type: 'ok', text: 'تم حفظ الإعدادات.' });
        await load(lastRunRef.current);
        return true;
      } catch (err: unknown) {
        if (isConflictError(err)) {
          await load(lastRunRef.current);
          setMessage({
            type: 'err',
            text: 'تغيّرت الإعدادات في نافذة أخرى — تم تحميل آخر نسخة',
          });
          return false;
        }
        setMessage({ type: 'err', text: errorText(err, 'تعذر حفظ الإعدادات.') });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const putOverride = useCallback(
    async (input: OrganizationOverride) => {
      setBusy(true);
      setMessage(null);
      try {
        const res = await educationalOrganizationService.putOverride(input);
        lastRunRef.current = true;
        setData(res);
        setMessage({ type: 'ok', text: 'تم حفظ التعديل.' });
      } catch (err: unknown) {
        setMessage({ type: 'err', text: errorText(err, 'تعذر حفظ التعديل.') });
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const deleteOverride = useCallback(
    async (params: OrganizationOverrideDeleteQuery) => {
      setBusy(true);
      setMessage(null);
      try {
        const res = await educationalOrganizationService.deleteOverride(params);
        lastRunRef.current = true;
        setData(res);
        setMessage({ type: 'ok', text: 'تم إلغاء التعديل.' });
      } catch (err: unknown) {
        setMessage({ type: 'err', text: errorText(err, 'تعذر إلغاء التعديل.') });
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const acceptGroup = useCallback(
    (ruleId: number) =>
      runAction(async () => {
        const group = await educationalOrganizationService.acceptGroup(station, ruleId);
        setData((prev) =>
          prev
            ? { ...prev, createdGroups: { ...(prev.createdGroups ?? {}), [String(ruleId)]: group.id } }
            : prev,
        );
        return `تم إنشاء الفوج «${group.nameAr}».`;
      }, false),
    [runAction, station],
  );

  const planInterview = useCallback(
    (ruleId: number, studentId: number) =>
      runAction(async () => {
        await educationalOrganizationService.planInterview({
          station,
          ruleId,
          studentId,
          clientSubmissionId: crypto.randomUUID(),
        });
        return 'تمت برمجة المقابلة.';
      }, true),
    [runAction, station],
  );

  const createFollowUp = useCallback(
    (ruleId: number, studentId: number) =>
      runAction(async () => {
        await educationalOrganizationService.createFollowUp({
          station,
          ruleId,
          studentId,
        });
        return 'تم فتح بطاقة المتابعة.';
      }, true),
    [runAction, station],
  );

  const exportExcel = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    try {
      const blob = await educationalOrganizationService.exportXlsx(station);
      downloadBlob(blob, `organization-${station}.xlsx`);
    } catch (err: unknown) {
      setMessage({ type: 'err', text: errorText(err, 'تعذر تصدير الملف.') });
    } finally {
      setBusy(false);
    }
  }, [station]);

  const dismissMessage = useCallback(() => setMessage(null), []);

  return {
    data,
    loading,
    running,
    error,
    busy,
    message,
    dismissMessage,
    analyze,
    save,
    saveSettings,
    putOverride,
    deleteOverride,
    acceptGroup,
    planInterview,
    createFollowUp,
    exportExcel,
  };
}
