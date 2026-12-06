'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Info,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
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
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatDateTimeAr } from '@/lib/dashboard-format';
import { studioUrl } from '@/lib/studio-url';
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
        breadcrumbs={[{ label: 'مركز التوجيه', href: '/analyses' }, { label: 'التوجيه المسبق' }]}
        title="التوجيه المسبق"
        subtitle="اقتراح الشعبة لكل تلميذ ثم توزيعه على المقاعد، في محطتي ف1 وف2"
        actions={
          <>
            {draft?.lastFinalizedAt && (
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 rounded-xl border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <Link
                  href={studioUrl(
                    'pre-orientation-minutes',
                    `/orientation/pre/minutes/data?station=${station}`,
                    `محضر التوجيه المسبق (${ORIENTATION_STATION_AR[station]})`,
                    `/orientation/pre?station=${station}`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileText className="size-3.5" aria-hidden="true" />
                  <span>المحضر</span>
                </Link>
              </Button>
            )}
            {isFinal ? (
              <Button
                type="button"
                variant="outline"
                onClick={po.reopen}
                disabled={po.busy || readOnly}
                className="h-9 gap-1.5 rounded-xl text-xs"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>إعادة فتح</span>
              </Button>
            ) : (
              draft && (
                <Button
                  type="button"
                  onClick={() => setConfirmFinalize(true)}
                  disabled={po.busy}
                  className="h-9 gap-1.5 rounded-xl bg-[#1E293B] text-xs text-white hover:bg-[#0F172A]"
                >
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  <span>اعتماد</span>
                </Button>
              )
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label="المحطة" className="inline-flex rounded-xl bg-slate-100 p-1">
            {STATIONS.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={station === s}
                onClick={() => setStation(s)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  station === s ? 'bg-[#1E293B] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {ORIENTATION_STATION_AR[s]}
              </button>
            ))}
          </div>

          {draft && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={cn(
                  'inline-flex items-center rounded-lg border px-2.5 py-1 font-semibold',
                  isFinal
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700',
                )}
              >
                {isFinal ? 'نسخة معتمدة' : 'مسودة عمل'}
              </span>
              {draft.generatedAt && (
                <span className="text-[11px] text-slate-500">
                  آخر توليد: {formatDateTimeAr(draft.generatedAt)}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isFinal && (
            <Button
              type="button"
              onClick={() => po.generate(Boolean(draft))}
              disabled={po.busy || blocked || readOnly}
              variant={draft ? 'outline' : 'default'}
              className={cn(
                'h-9 gap-1.5 rounded-xl text-xs',
                draft && 'border-slate-200 bg-slate-50/80 text-slate-800 hover:bg-slate-100',
              )}
            >
              {draft ? (
                <RefreshCw className={cn('size-3.5', po.busy && 'animate-spin')} aria-hidden="true" />
              ) : (
                <Play className="size-3.5" aria-hidden="true" />
              )}
              <span>{draft ? 'إعادة التوليد' : 'توليد'}</span>
            </Button>
          )}
        </div>
      </div>

      <ListPage.Alert message={po.message} onDismiss={po.dismissMessage} />

      <div className="space-y-4">
        {po.loading ? (
          <div aria-busy="true" className="space-y-3">
            <span className="sr-only">جارٍ التحميل…</span>
            {[0, 1, 2].map((i) => (
              <div key={i} aria-hidden="true" className="h-16 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : po.error ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {po.error}
          </p>
        ) : data ? (
          <>
            {draft?.stale && !isFinal && (
              <p role="status" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
                <AlertTriangle className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>تغيّرت البيانات (العلامات أو الرغبات أو الإعدادات) منذ آخر توليد. أعد التوليد لتحديث النتيجة.</span>
              </p>
            )}
            {draft && !isFinal && draft.lastFinalizedAt && (
              <p role="status" className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">
                <Info className="size-4 shrink-0 text-sky-600" aria-hidden="true" />
                <span>أُعيد فتح المسودة. تبقى النسخة المعتمدة بتاريخ {formatDateTimeAr(draft.lastFinalizedAt)} هي المرجع حتى تعتمد من جديد.</span>
              </p>
            )}
            {isFinal && draft?.finalizedAt && (
              <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>النتيجة معتمدة بتاريخ {formatDateTimeAr(draft.finalizedAt)}.</span>
              </p>
            )}

            <PreOrientationReadiness items={data.readiness} />
            {!isFinal && !readOnly && (
              <PreOrientationSettingsForm
                settings={data.settings}
                scope={data.settingsScope}
                disabled={po.busy}
                defaultCollapsed={Boolean(draft)}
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
            ) : !blocked && !readOnly ? (
              <ListPage.Card className="p-8 text-center">
                <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    البيانات جاهزة لتوليد {ORIENTATION_STATION_AR[station]}
                  </h2>
                  <p className="text-sm text-slate-600">
                    لم تُولَّد هذه المحطة بعد. راجع الجاهزية والإعدادات أعلاه ثم اضغط «توليد» لحساب الاقتراحات وتوزيع المقاعد.
                  </p>
                </div>
              </ListPage.Card>
            ) : (
              <ListPage.Card className="p-8 text-center">
                <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">لم تُولَّد هذه المحطة بعد</h2>
                  <p className="text-sm text-slate-600">
                    يرجى مراجعة عناصر الجاهزية أعلاه واستكمال البيانات المطلوبة ليتاح زر «توليد».
                  </p>
                </div>
              </ListPage.Card>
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
