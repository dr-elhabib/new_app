'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  FileText,
  Play,
  RefreshCw,
  RotateCcw,
  Stethoscope,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  formatClassCodeAr,
  formatLevelAr,
  PROGRESSIVE_STATION_AR,
  type OrientationStation,
  PROGRESSIVE_READINESS_AR,
  type ProgressiveReadinessCode,
  type ProgressiveStudentRow,
  readinessBlocks,
} from '@oriachad/shared';
import { AnalysisReadinessBanner } from '@/components/analyses/AnalysisReadinessBanner';
import { ListPage } from '@/components/list-page';
import { ProgressiveDistributionCard } from '@/components/orientation/progressive/ProgressiveDistributionCard';
import { ProgressiveMovementPanel } from '@/components/orientation/progressive/ProgressiveMovementPanel';
import { ProgressiveOverview } from '@/components/orientation/progressive/ProgressiveOverview';
import { ProgressiveStudentsTable } from '@/components/orientation/progressive/ProgressiveStudentsTable';
import { ProgressiveTrajectoryDrawer } from '@/components/orientation/progressive/ProgressiveTrajectoryDrawer';
import { ProgressiveWorkList } from '@/components/orientation/progressive/ProgressiveWorkList';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { studioUrl } from '@/lib/studio-url';
import { useUrlParam } from '@/lib/use-url-param';
import { cn } from '@/lib/utils';
import { useProgressiveOrientation } from './use-progressive-orientation';

const STATIONS: OrientationStation[] = ['T1', 'T1T2'];
const toStation = (v: string): OrientationStation => (v === 'T1T2' ? 'T1T2' : 'T1');

type TabKey = 'worklist' | 'students' | 'movement';

/** Wording when a progressive readiness check passes. */
const PROGRESSIVE_READY_AR: Record<ProgressiveReadinessCode, string> = {
  NO_STUDENTS: 'التلاميذ مسجلون',
  NO_GRADES: 'نتائج الفصل متوفرة',
  NO_PROFILES: 'ملامح التوجيه مضبوطة',
  NO_DESIRES: 'رغبات التلاميذ مسجلة',
  NO_RULES: 'شروط التشخيص مضبوطة',
  ARRIVALS: 'لا يوجد تلاميذ وافدون جدد',
  DEPARTURES: 'لا يوجد تلاميذ مغادرون',
};

function StationSwitch({
  value,
  onChange,
}: {
  value: OrientationStation;
  onChange: (station: OrientationStation) => void;
}) {
  return (
    <div
      role="group"
      aria-label="اختيار المحطة"
      className="flex items-center rounded-xl border border-slate-200/60 bg-slate-100 p-1"
    >
      {STATIONS.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={value === s}
          onClick={() => onChange(s)}
          className={cn(
            'rounded-lg px-3 py-1 text-xs font-semibold transition-colors',
            value === s ? 'bg-[#1E293B] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900',
          )}
        >
          {PROGRESSIVE_STATION_AR[s]}
        </button>
      ))}
    </div>
  );
}

function ProgressiveOrientationContent() {
  const [stationParam, setStationParam] = useUrlParam('station', 'T1');
  const station = toStation(stationParam);
  const prog = useProgressiveOrientation(station);
  const [selectedStudent, setSelectedStudent] = useState<ProgressiveStudentRow | null>(null);
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<'ALL' | number>('ALL');
  const [activeTab, setActiveTab] = useState<TabKey>('worklist');

  const data = prog.data;
  const draft = data?.draft ?? null;
  const blocked = data ? readinessBlocks(data.readiness) : true;
  const isFinal = draft?.status === 'FINAL';
  const readOnly = data !== null && data.readiness.length === 0;

  const notesByStudent = useMemo(
    () => new Map((data?.notes ?? []).map((n) => [n.studentId, n.noteAr])),
    [data?.notes],
  );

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

  const filteredStudents = useMemo(() => {
    if (classFilter === 'ALL') return studentsByLevel;
    return studentsByLevel.filter((s) => s.classId === classFilter);
  }, [classFilter, studentsByLevel]);

  const filteredFindings = useMemo(() => {
    const all = draft?.result.findings ?? [];
    if (levelFilter === 'ALL' && classFilter === 'ALL') return all;
    const allowedIds = new Set(filteredStudents.map((s) => s.studentId));
    return all.filter((f) => f.target.kind !== 'STUDENT' || allowedIds.has(Number(f.target.id)));
  }, [classFilter, draft?.result.findings, filteredStudents, levelFilter]);

  const diagnosedStudentCount = useMemo(
    () =>
      new Set(
        filteredFindings
          .filter((f) => f.target.kind === 'STUDENT')
          .map((f) => Number(f.target.id)),
      ).size,
    [filteredFindings],
  );

  const effectiveClassId =
    classFilter !== 'ALL' ? classFilter : (classesInDraft[0]?.id ?? '');

  const showMovementTab =
    station === 'T1T2' ||
    (draft?.result.movement.length ?? 0) > 0 ||
    (draft?.result.departures.length ?? 0) > 0;

  const tabs: ReadonlyArray<{ key: TabKey; label: string; count?: number; icon: React.ReactNode }> = [
    {
      key: 'worklist',
      label: 'قائمة التدخل',
      count: diagnosedStudentCount,
      icon: <Stethoscope className="size-3.5" aria-hidden="true" />,
    },
    {
      key: 'students',
      label: 'التلاميذ',
      count: filteredStudents.length,
      icon: <Users className="size-3.5" aria-hidden="true" />,
    },
    ...(showMovementTab
      ? [
          {
            key: 'movement' as const,
            label: 'حركة التوجيه والمغادرون',
            count: (draft?.result.movement.length ?? 0) + (draft?.result.departures.length ?? 0),
            icon: <TrendingUp className="size-3.5" aria-hidden="true" />,
          },
        ]
      : []),
  ];
  const tab = tabs.find((t) => t.key === activeTab)?.key ?? 'worklist';

  const handleStationChange = (next: OrientationStation) => {
    setLevelFilter('ALL');
    setClassFilter('ALL');
    setStationParam(next);
  };

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'مركز التوجيه', href: '/analyses' }, { label: 'التوجيه التدريجي' }]}
        title="التوجيه التدريجي"
        subtitle="متابعة تطور التوجيه بين المحطتين ف1 وف2، سجل الرغبات، وقائمة التدخل"
        actions={
          <>
            {isFinal && (
              <>
                {effectiveClassId !== '' && (
                  <Button
                    asChild
                    variant="outline"
                    className="h-9 gap-1.5 rounded-xl text-xs"
                  >
                    <Link
                      href={studioUrl(
                        'progressive-orientation-card',
                        `/orientation/progressive/cards/data?station=${station}&classId=${effectiveClassId}`,
                        `بطاقات المسار (${classesInDraft.find((c) => c.id === effectiveClassId)?.code ?? ''})`,
                        `/orientation/progressive?station=${station}`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <FileText className="size-3.5" aria-hidden="true" />
                      <span>بطاقات المسار</span>
                    </Link>
                  </Button>
                )}
                <Button
                  asChild
                  variant="outline"
                  className="h-9 gap-1.5 rounded-xl border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <Link
                    href={studioUrl(
                      'progressive-orientation-minutes',
                      `/orientation/progressive/minutes/data?station=${station}`,
                      `محضر التوجيه التدريجي (${PROGRESSIVE_STATION_AR[station]})`,
                      `/orientation/progressive?station=${station}`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <FileText className="size-3.5" aria-hidden="true" />
                    <span>طباعة التقرير الرسمي</span>
                  </Link>
                </Button>
              </>
            )}
            {isFinal ? (
              <Button
                type="button"
                variant="outline"
                onClick={prog.reopen}
                disabled={prog.busy || readOnly}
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
                  disabled={prog.busy || readOnly}
                  className="h-9 gap-1.5 rounded-xl bg-emerald-700 text-xs text-white hover:bg-emerald-800"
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
          <StationSwitch value={station} onChange={handleStationChange} />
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
          {!readOnly && !isFinal && (
            <Button
              type="button"
              onClick={() => prog.generate(Boolean(draft))}
              disabled={prog.loading || prog.busy || blocked}
              variant={draft ? 'outline' : 'default'}
              className={cn(
                'h-9 gap-1.5 rounded-xl text-xs',
                draft && 'border-slate-200 bg-slate-50/80 text-slate-800 hover:bg-slate-100',
              )}
            >
              {draft ? (
                <RefreshCw className={cn('size-3.5', prog.busy && 'animate-spin')} aria-hidden="true" />
              ) : (
                <Play className="size-3.5" aria-hidden="true" />
              )}
              <span>{prog.busy ? 'جاري التحليل…' : draft ? 'إعادة التحليل' : 'تنفيذ التحليل'}</span>
            </Button>
          )}
        </div>
      </div>

      <ListPage.Alert message={prog.message} onDismiss={prog.dismissMessage} />

      {prog.loading && !data ? (
        <div aria-busy="true" className="space-y-3">
          <span className="sr-only">جارٍ تحميل التوجيه التدريجي…</span>
          {[0, 1, 2].map((i) => (
            <div key={i} aria-hidden="true" className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : prog.error ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {prog.error}
        </p>
      ) : data ? (
        <div className="space-y-4">
          {draft?.stale && !isFinal && !readOnly && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <span>توجد تحديثات جديدة في المحطات أو الرغبات منذ آخر توليد.</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={prog.busy}
                onClick={() => prog.generate(true)}
                className="h-8 gap-1.5 rounded-lg bg-white text-xs"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>تحديث النتائج</span>
              </Button>
            </div>
          )}

          {data.readiness.length > 0 && (
            <AnalysisReadinessBanner
              items={data.readiness}
              problemAr={PROGRESSIVE_READINESS_AR}
              okAr={PROGRESSIVE_READY_AR}
            />
          )}

          {draft ? (
            <>
              <ProgressiveOverview overview={draft.result.overview} />
              <ProgressiveDistributionCard
                students={filteredStudents}
                findings={filteredFindings}
                handled={data.handled}
              />
              <ListPage.Card>
                <div
                  role="tablist"
                  aria-label="تفاصيل التوجيه التدريجي"
                  className="flex flex-wrap gap-1 border-b border-slate-100 px-3 pt-2"
                >
                  {tabs.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={tab === t.key}
                      onClick={() => setActiveTab(t.key)}
                      className={cn(
                        'inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors',
                        tab === t.key
                          ? 'border-[#1E293B] text-slate-900'
                          : 'border-transparent text-slate-500 hover:text-slate-800',
                      )}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                      {t.count !== undefined && (
                        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-600">
                          {t.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <div role="tabpanel" className="p-4">
                  {tab === 'worklist' && (
                    <ProgressiveWorkList
                      station={station}
                      students={filteredStudents}
                      findings={filteredFindings}
                      proposedGroups={draft.result.proposedGroups}
                      handled={data.handled}
                      handledLinks={data.handledLinks}
                      createdGroups={data.createdGroups}
                      busy={prog.busy}
                      readOnly={readOnly}
                      onSelectStudent={setSelectedStudent}
                      onPlanInterview={prog.planInterview}
                      onOpenFollowUp={prog.openFollowUp}
                      onAcceptGroup={prog.acceptGroup}
                    />
                  )}
                  {tab === 'students' && (
                    <ProgressiveStudentsTable
                      station={station}
                      students={filteredStudents}
                      findings={filteredFindings}
                      onSelectStudent={setSelectedStudent}
                    />
                  )}
                  {tab === 'movement' && (
                    <ProgressiveMovementPanel
                      movement={draft.result.movement}
                      departures={draft.result.departures}
                    />
                  )}
                </div>
              </ListPage.Card>
            </>
          ) : !blocked && !readOnly ? (
            <ListPage.Card className="p-8 text-center">
              <div className="mx-auto flex max-w-md flex-col items-center gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  البيانات جاهزة لمحطة {PROGRESSIVE_STATION_AR[station]}
                </h2>
                <p className="text-sm text-slate-600">
                  اضغط على «تنفيذ التحليل» لعرض ملخص التطور وقائمة التدخل ومسار التلاميذ.
                </p>
                <Button
                  type="button"
                  onClick={() => prog.generate(false)}
                  disabled={prog.loading || prog.busy}
                  className="mt-1 h-9 gap-2 text-xs"
                >
                  <Play className="size-3.5" aria-hidden="true" />
                  <span>بدء التحليل</span>
                </Button>
              </div>
            </ListPage.Card>
          ) : null}
        </div>
      ) : null}

      <ProgressiveTrajectoryDrawer
        station={station}
        student={selectedStudent}
        findings={draft?.result.findings ?? []}
        initialNote={selectedStudent ? (notesByStudent.get(selectedStudent.studentId) ?? '') : ''}
        readOnly={readOnly || isFinal}
        onClose={() => setSelectedStudent(null)}
        onSaveNote={prog.saveNote}
      />

      <ConfirmDialog
        open={confirmFinalize}
        onOpenChange={setConfirmFinalize}
        title="اعتماد التوجيه التدريجي"
        description="سيتم تجميد نسخة رسمية من التوجيه التدريجي وحساب حالات المعالجة وتحديث بطاقات التحليل."
        confirmLabel="اعتماد"
        onConfirm={() => {
          setConfirmFinalize(false);
          void prog.finalize();
        }}
      />
    </ListPage>
  );
}

export default function ProgressiveOrientationPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">جارٍ التحميل…</div>}>
      <ProgressiveOrientationContent />
    </Suspense>
  );
}
