'use client';

import { Suspense, useState } from 'react';
import { CheckCircle2, FileText, FlaskConical, Play, RefreshCw, RotateCcw } from 'lucide-react';
import {
  ORIENTATION_STATION_AR,
  type OrientationStation,
  readinessBlocks,
  type StudentOrientationRow,
} from '@oriachad/shared';
import { PreOrientationOverrideDialog } from '@/components/orientation/PreOrientationOverrideDialog';
import { PreOrientationReadiness } from '@/components/orientation/PreOrientationReadiness';
import { PreOrientationResults } from '@/components/orientation/PreOrientationResults';
import { PreOrientationSettingsForm } from '@/components/orientation/PreOrientationSettingsForm';
import { PreOrientationWhatIfDrawer } from '@/components/orientation/PreOrientationWhatIfDrawer';
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatDateTimeAr } from '@/lib/dashboard-format';
import { useUrlParam } from '@/lib/use-url-param';
import { cn } from '@/lib/utils';
import { usePreOrientation } from './use-pre-orientation';

const STATIONS: OrientationStation[] = ['T1', 'T1T2'];
const toStation = (v: string): OrientationStation => (v === 'T1T2' ? 'T1T2' : 'T1');

function PreOrientationContent() {
  const [stationParam, setStation] = useUrlParam('station', 'T1');
  const station = toStation(stationParam);
  const po = usePreOrientation(station);
  const [overrideFor, setOverrideFor] = useState<StudentOrientationRow | null>(null);
  const [whatIfOpen, setWhatIfOpen] = useState(false);
  const [confirmFinalize, setConfirmFinalize] = useState(false);

  const data = po.data;
  const draft = data?.draft ?? null;
  const blocked = data ? readinessBlocks(data.readiness) : true;
  const isFinal = draft?.status === 'FINAL';
  // A past year answers without readiness: its history is shown, never recomputed or changed.
  const readOnly = data !== null && data.readiness.length === 0;

  return (
    <ListPage>
      <ListPage.Header
        title="التوجيه المسبق"
        subtitle="اقتراح الشعبة لكل تلميذ ثم توزيعه على المقاعد، في محطتي ف1 وف2"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {draft && !isFinal && (
              <Button type="button" variant="outline" onClick={() => setWhatIfOpen(true)} disabled={po.busy}>
                <FlaskConical className="me-1.5 size-4" aria-hidden="true" />
                ماذا لو؟
              </Button>
            )}
            {draft?.lastFinalizedAt && (
              <Button type="button" variant="outline" onClick={po.downloadMinutes} disabled={po.busy}>
                <FileText className="me-1.5 size-4" aria-hidden="true" />
                المحضر
              </Button>
            )}
            {isFinal ? (
              <Button type="button" variant="outline" onClick={po.reopen} disabled={po.busy || readOnly}>
                <RotateCcw className="me-1.5 size-4" aria-hidden="true" />
                إعادة فتح
              </Button>
            ) : (
              <>
                <Button type="button" onClick={() => po.generate(Boolean(draft))} disabled={po.busy || blocked || readOnly}>
                  {draft ? <RefreshCw className="me-1.5 size-4" aria-hidden="true" /> : <Play className="me-1.5 size-4" aria-hidden="true" />}
                  {draft ? 'إعادة التوليد' : 'توليد'}
                </Button>
                {draft && (
                  <Button type="button" variant="outline" onClick={() => setConfirmFinalize(true)} disabled={po.busy}>
                    <CheckCircle2 className="me-1.5 size-4" aria-hidden="true" />
                    اعتماد
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      <div className="space-y-4">
        <div role="tablist" aria-label="المحطة" className="flex w-fit gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {STATIONS.map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={station === s}
              onClick={() => setStation(s)}
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                station === s ? 'bg-[#1E293B] text-white' : 'text-slate-600 hover:text-slate-900',
              )}
            >
              {ORIENTATION_STATION_AR[s]}
            </button>
          ))}
        </div>

        {po.message && (
          <div
            role={po.message.type === 'err' ? 'alert' : 'status'}
            className={cn(
              'flex items-start justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm',
              po.message.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700',
            )}
          >
            <span>{po.message.text}</span>
            <button type="button" onClick={po.dismissMessage} aria-label="إخفاء" className="text-xs underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              ×
            </button>
          </div>
        )}

        {po.loading ? (
          <p aria-live="polite" className="p-8 text-center text-sm text-slate-500">
            جارٍ التحميل…
          </p>
        ) : po.error ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {po.error}
          </p>
        ) : data ? (
          <>
            {draft?.stale && !isFinal && (
              <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
                تغيّرت البيانات (العلامات أو الرغبات أو الإعدادات) منذ آخر توليد. أعد التوليد لتحديث النتيجة.
              </p>
            )}
            {draft && !isFinal && draft.lastFinalizedAt && (
              <p role="status" className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">
                أُعيد فتح المسودة. تبقى النسخة المعتمدة بتاريخ {formatDateTimeAr(draft.lastFinalizedAt)} هي المرجع حتى تعتمد من جديد.
              </p>
            )}
            {isFinal && draft?.finalizedAt && (
              <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
                النتيجة معتمدة بتاريخ {formatDateTimeAr(draft.finalizedAt)}.
              </p>
            )}

            <PreOrientationReadiness items={data.readiness} />
            {!isFinal && !readOnly && (
              <PreOrientationSettingsForm
                settings={data.settings}
                scope={data.settingsScope}
                disabled={po.busy}
                onSave={po.saveSettings}
              />
            )}

            {draft ? (
              <PreOrientationResults
                result={draft.result}
                overrides={data.overrides}
                diff={data.diffFromF1}
                canEdit={!isFinal && !readOnly && !po.busy}
                onOverride={setOverrideFor}
                onDeleteOverride={po.deleteOverride}
                actions={
                  isFinal && !readOnly
                    ? { onAcceptGroup: po.acceptGroup, onPlanInterview: po.planInterview, busy: po.busy }
                    : undefined
                }
              />
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                لم تُولَّد هذه المحطة بعد. راجع الجاهزية والإعدادات ثم اضغط «توليد».
              </p>
            )}

            {draft && (
              <>
                <PreOrientationOverrideDialog
                  open={overrideFor !== null}
                  onOpenChange={(open) => !open && setOverrideFor(null)}
                  student={overrideFor}
                  options={draft.inputs.options}
                  onSave={po.upsertOverride}
                />
                <PreOrientationWhatIfDrawer
                  open={whatIfOpen}
                  onOpenChange={setWhatIfOpen}
                  inputs={draft.inputs}
                  baseResult={draft.result}
                  onApply={(targetStreams) =>
                    po.saveSettings({ ...data.settings.body, targetStreams: { ...data.settings.body.targetStreams, ...targetStreams } })
                  }
                />
                <ConfirmDialog
                  open={confirmFinalize}
                  onOpenChange={setConfirmFinalize}
                  title="اعتماد النتيجة"
                  description="تُحسب النتيجة من جديد على الخادم وتُثبّت في السجل، وتُحدّث البطاقات وتكتمل خطوة التحليل. يمكنك إعادة فتحها لاحقًا."
                  confirmLabel="اعتماد"
                  busy={po.busy}
                  onConfirm={async () => {
                    await po.finalize();
                    setConfirmFinalize(false);
                  }}
                />
              </>
            )}
          </>
        ) : null}
      </div>
    </ListPage>
  );
}

export default function PreOrientationPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">جارٍ التحميل…</div>}>
      <PreOrientationContent />
    </Suspense>
  );
}
