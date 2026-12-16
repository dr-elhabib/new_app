'use client';

import { Suspense, useMemo, useState } from 'react';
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
  formatClassCodeAr,
  formatLevelAr,
  ORIENTATION_STATION_AR,
  type OrientationStation,
  type PreOrientationResult,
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
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<'ALL' | number>('ALL');

  const data = po.data;
  const draft = data?.draft ?? null;
  const blocked = data ? readinessBlocks(data.readiness) : true;
  const isFinal = draft?.status === 'FINAL';
  // A past year answers without readiness: its history is shown, never recomputed or changed.
  const readOnly = data !== null && data.readiness.length === 0;

  const levelsInDraft = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of draft?.result.students ?? []) {
      counts.set(s.levelCode, (counts.get(s.levelCode) ?? 0) + 1);
    }
    return [...counts.entries()].map(([levelCode, count]) => ({ levelCode, count }));
  }, [draft?.result.students]);

  const studentsByLevel = useMemo(() => {
    const all = draft?.result.students ?? [];
    if (levelFilter === 'ALL') return all;
    return all.filter((s) => s.levelCode === levelFilter);
  }, [draft?.result.students, levelFilter]);

  const classesInDraft = useMemo(() => {
    const map = new Map<number, { code: string; count: number }>();
    for (const s of studentsByLevel) {
      const prev = map.get(s.classId);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(s.classId, { code: formatClassCodeAr(s.classCode), count: 1 });
      }
    }
    return [...map.entries()].map(([id, info]) => ({ id, code: info.code, count: info.count }));
  }, [studentsByLevel]);

  const filteredResult = useMemo<PreOrientationResult | null>(() => {
    const raw = draft?.result ?? null;
    if (!raw) return null;
    if (levelFilter === 'ALL' && classFilter === 'ALL') return raw;
    const students =
      classFilter === 'ALL'
        ? studentsByLevel
        : studentsByLevel.filter((s) => s.classId === classFilter);
    const studentIds = new Set(students.map((s) => s.studentId));
    const statusCounts: PreOrientationResult['statusCounts'] = {
      total: students.length,
      placed: students.filter((s) => s.placementOutcome === 'PLACED').length,
      waiting: students.filter((s) => s.placementOutcome === 'WAITING').length,
      CANDIDATE: students.filter((s) => s.status === 'CANDIDATE').length,
      NO_WISHES: students.filter((s) => s.status === 'NO_WISHES').length,
      INCOMPLETE: students.filter((s) => s.status === 'INCOMPLETE').length,
      EXPECTED_REPEAT: students.filter((s) => s.status === 'EXPECTED_REPEAT').length,
      EXPECTED_LEAVE: students.filter((s) => s.status === 'EXPECTED_LEAVE').length,
      NO_STREAM_WISH: students.filter((s) => s.status === 'NO_STREAM_WISH').length,
    };
    const byDiagnosis = raw.byDiagnosis
      .map((g) => ({
        ...g,
        students: g.students.filter((s) => studentIds.has(s.studentId)),
      }))
      .filter((g) => g.students.length > 0 || g.others.length > 0);
    return {
      ...raw,
      students,
      statusCounts,
      streams:
        levelFilter === 'ALL'
          ? raw.streams
          : raw.streams.filter((st) => st.levelCode === levelFilter),
      findings: raw.findings.filter(
        (f) => f.target.kind !== 'STUDENT' || studentIds.has(Number(f.target.id)),
      ),
      byDiagnosis,
    };
  }, [classFilter, draft?.result, levelFilter, studentsByLevel]);

  const handleStationChange = (next: OrientationStation) => {
    setLevelFilter('ALL');
    setClassFilter('ALL');
    setStation(next);
  };

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'مركز التوجيه', href: '/analyses' }, { label: 'التوجيه المسبق' }]}
        title="التوجيه المسبق"
        subtitle="اقتراح الشعبة لكل تلميذ ثم توزيعه على المقاعد، في محطتي ف1 وف2"
        actions={
          <>
            {isFinal && (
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
                  <span>طباعة التقرير الرسمي</span>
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
                  <span>اعتماد النتيجة</span>
                </Button>
              )
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label="المحطة" className="flex items-center rounded-xl border border-slate-200/60 bg-slate-100 p-1">
            {STATIONS.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={station === s}
                onClick={() => handleStationChange(s)}
                className={cn(
                  'rounded-lg px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  station === s ? 'bg-[#1E293B] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {ORIENTATION_STATION_AR[s]}
              </button>
            ))}
          </div>
          {levelsInDraft.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">المستوى:</span>
              <select
                aria-label="تصفية حسب المستوى"
                value={levelFilter}
                onChange={(e) => {
                  setLevelFilter(e.target.value);
                  setClassFilter('ALL');
                }}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">كل المستويات ({draft?.result.students.length ?? 0} تلميذ)</option>
                {levelsInDraft.map((l) => (
                  <option key={l.levelCode} value={l.levelCode}>
                    {formatLevelAr(l.levelCode)} ({l.count} تلميذ)
                  </option>
                ))}
              </select>
            </div>
          )}
          {classesInDraft.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">القسم:</span>
              <select
                aria-label="تصفية حسب القسم"
                value={classFilter}
                onChange={(e) =>
                  setClassFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                }
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">كل الأقسام ({studentsByLevel.length} تلميذ)</option>
                {classesInDraft.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} ({c.count} تلميذ)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {(levelFilter !== 'ALL' || classFilter !== 'ALL') && (
            <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
              نطاق العرض:{' '}
              {classFilter !== 'ALL'
                ? (classesInDraft.find((c) => c.id === classFilter)?.code ?? '')
                : formatLevelAr(levelFilter)}
            </span>
          )}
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
              <span>{po.busy ? 'جاري التحليل…' : draft ? 'إعادة التحليل' : 'تنفيذ التحليل'}</span>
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

            {filteredResult ? (
              <PreOrientationResults
                result={filteredResult}
                overrides={data.overrides}
                diff={data.diffFromF1}
                handledLinks={data.handledLinks}
                createdGroups={data.createdGroups}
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
