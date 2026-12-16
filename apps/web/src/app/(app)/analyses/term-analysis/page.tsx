'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Building2, FileSpreadsheet, Play, Printer, RefreshCw, Save, Stethoscope, TrendingUp, Users } from 'lucide-react';
import {
  formatClassCodeAr,
  formatLevelAr,
  formatStreamAr,
  readinessBlocks,
  TERM_KEY_AR,
  TERM_READINESS_AR,
  type TermAnalysisResult,
  type TermKey,
  type TermReadinessCode,
} from '@oriachad/shared';
import { AnalysisReadinessBanner } from '@/components/analyses/AnalysisReadinessBanner';
import { AnalysisTabs } from '@/components/analyses/AnalysisTabs';
import { DiagnosesPanel } from '@/components/analyses/DiagnosesPanel';
import { SegmentedSwitch } from '@/components/analyses/SegmentedSwitch';
import { SnapshotHistoryModalButton } from '@/components/analyses/SnapshotHistoryModalButton';
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { studioUrl } from '@/lib/studio-url';
import { useUrlParam } from '@/lib/use-url-param';
import { cn } from '@/lib/utils';
import { DistributionOverviewCard } from './components/DistributionOverviewCard';
import { ProgressLists } from './components/ProgressLists';
import { StatsTable } from './components/StatsTable';
import { StudentsTable } from './components/StudentsTable';
import { SubjectsTable } from './components/SubjectsTable';
import { SummaryTiles } from './components/SummaryTiles';
import { YearOverYearCard } from './components/YearOverYearCard';
import { useTermAnalysis } from './use-term-analysis';

/** Wording when a readiness check passes. */
const READY_AR: Record<TermReadinessCode, string> = {
  NO_ENROLLMENTS: 'التلاميذ مسجلون',
  NO_TERM_GRADES: 'نتائج الفصل مستوردة',
  INCOMPLETE_CLASSES: 'نتائج كل الأقسام مكتملة',
  STUDENTS_WITHOUT_AVERAGE: 'لكل التلاميذ معدل',
  TERM_NOT_LOCKED: 'الفصل مقفل',
  NO_RULES: 'شروط التشخيص محددة',
  NO_PREVIOUS_TERM: 'نتائج الفصل السابق متوفرة',
  ANNUAL_NEEDS_ALL_TERMS: 'نتائج الفصول الثلاثة متوفرة',
  AVERAGE_MISMATCH: 'المعدلات الرسمية توافق المعدلات المحسوبة',
  PAST_YEAR_HISTORY_ONLY: TERM_READINESS_AR.PAST_YEAR_HISTORY_ONLY,
};

const TERM_OPTIONS: ReadonlyArray<{ key: TermKey; label: string }> = (
  ['T1', 'T2', 'T3', 'ANNUAL'] as const
).map((key) => ({ key, label: TERM_KEY_AR[key] }));

const fmtStat = (v: number | null) => (v === null ? '—' : v.toFixed(2));
const pctStat = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`);
const fmtDelta = (v: number | null) => (v === null ? '—' : v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2));
const fmtIntDelta = (v: number) => (v > 0 ? `+${v}` : String(v));
const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('ar-DZ', { dateStyle: 'medium', timeStyle: 'short' });

type TabKey = 'classes' | 'subjects' | 'students' | 'diagnoses' | 'progress';
type GroupSubTab = 'classes' | 'streams' | 'levels';

const toTerm = (value: string): TermKey => TERM_OPTIONS.find((t) => t.key === value)?.key ?? 'T1';

function GroupsTab({
  result,
  onSelectClass,
}: {
  result: TermAnalysisResult;
  onSelectClass: (classId: number) => void;
}) {
  const [subTab, setSubTab] = useState<GroupSubTab>('classes');
  const subTabs: ReadonlyArray<{ key: GroupSubTab; label: string; count: number }> = [
    { key: 'classes', label: 'الأقسام', count: result.classes.length },
    ...(result.streams.length > 0 ? [{ key: 'streams' as const, label: 'الشعب', count: result.streams.length }] : []),
    { key: 'levels', label: 'المستويات', count: result.levels.length },
  ];
  const activeSubTab = subTabs.some((t) => t.key === subTab) ? subTab : 'classes';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
            مكتمل
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
            ناقص
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50 p-1">
          {subTabs.map((st) => (
            <button
              key={st.key}
              type="button"
              onClick={() => setSubTab(st.key)}
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-semibold transition-colors',
                activeSubTab === st.key
                  ? 'bg-[#1E293B] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {activeSubTab === 'classes' && (
        <StatsTable
          captionAr="الأقسام"
          showRank
          onRowClick={(key) => onSelectClass(Number(key))}
          rows={result.classes.map((c) => ({
            key: String(c.classId),
            labelAr: formatClassCodeAr(c.code),
            stats: c,
            rank: c.rankInLevel,
          }))}
        />
      )}
      {activeSubTab === 'streams' && (
        <StatsTable
          captionAr="الشعب"
          showRank
          rows={result.streams.map((s) => ({
            key: `${s.levelCode}-${s.streamCode}`,
            labelAr: `${formatStreamAr(s.streamCode)} (${formatLevelAr(s.levelCode)})`,
            stats: s,
            rank: s.rankInLevel,
          }))}
        />
      )}
      {activeSubTab === 'levels' && (
        <StatsTable
          captionAr="المستويات"
          rows={result.levels.map((l) => ({ key: l.levelCode, labelAr: formatLevelAr(l.levelCode), stats: l }))}
        />
      )}
    </div>
  );
}

function TermAnalysisContent() {
  const [termParam, setTerm] = useUrlParam('term', 'T1');
  const [tabParam, setTab] = useUrlParam('tab', 'classes');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<number | null>(null);
  const term = toTerm(termParam);
  const {
    data,
    loading,
    running,
    error,
    busy,
    message,
    dismissMessage,
    analyze,
    save,
    acceptGroup,
    planInterview,
    createFollowUp,
    exportExcel,
  } = useTermAnalysis(term);

  const rawResult = data?.result ?? null;
  const result = useMemo<TermAnalysisResult | null>(() => {
    if (!rawResult || levelFilter === 'ALL') return rawResult;
    const classes = rawResult.classes.filter((c) => c.levelCode === levelFilter);
    const classIds = new Set(classes.map((c) => c.classId));
    const students = rawResult.students.filter((s) => classIds.has(s.classId));
    const studentIds = new Set(students.map((s) => s.studentId));
    const levelStats = rawResult.levels.find((l) => l.levelCode === levelFilter);
    const byDiagnosis = rawResult.byDiagnosis
      .map((g) => ({
        ...g,
        students: g.students.filter((s) => studentIds.has(s.studentId)),
      }))
      .filter((g) => g.students.length > 0 || g.others.length > 0);
    const progress = rawResult.progress
      ? {
          declined: rawResult.progress.declined.filter((s) => classIds.has(s.classId)),
          improved: rawResult.progress.improved.filter((s) => classIds.has(s.classId)),
        }
      : null;

    return {
      ...rawResult,
      establishment: levelStats
        ? { ...levelStats, byGender: rawResult.establishment.byGender }
        : rawResult.establishment,
      levels: levelStats ? [levelStats] : [],
      streams: rawResult.streams.filter((s) => s.levelCode === levelFilter),
      classes,
      subjects: rawResult.subjects.filter((s) => s.levelCode === null || s.levelCode === levelFilter),
      students,
      byDiagnosis,
      progress,
    };
  }, [rawResult, levelFilter]);
  const historyOnly = data?.readiness.some((r) => r.code === 'PAST_YEAR_HISTORY_ONLY') ?? false;
  const blocked = !data || readinessBlocks(data.readiness);
  const diagnosedCount = result
    ? new Set(result.byDiagnosis.flatMap((d) => d.students.map((s) => s.studentId))).size
    : 0;
  const tabs: ReadonlyArray<{ key: TabKey; label: string; count?: number; icon: React.ReactNode }> = [
    { key: 'classes', label: 'الأقسام والشعب', count: result?.classes.length, icon: <Building2 className="size-3.5" aria-hidden="true" /> },
    { key: 'subjects', label: 'المواد', count: result?.subjects.length, icon: <BookOpen className="size-3.5" aria-hidden="true" /> },
    { key: 'students', label: 'التلاميذ', count: result?.students.length, icon: <Users className="size-3.5" aria-hidden="true" /> },
    { key: 'diagnoses', label: 'التشخيصات', count: diagnosedCount, icon: <Stethoscope className="size-3.5" aria-hidden="true" /> },
    ...(result?.progress
      ? [{ key: 'progress' as const, label: 'التطور', icon: <TrendingUp className="size-3.5" aria-hidden="true" /> }]
      : []),
  ];
  const tab = tabs.find((t) => t.key === tabParam)?.key ?? 'classes';

  const handleTermChange = (next: TermKey) => {
    setLevelFilter('ALL');
    setClassFilter(null);
    setTerm(next);
  };
  const handleLevelChange = (next: string) => {
    setLevelFilter(next);
    setClassFilter(null);
  };
  const handleSelectClass = (classId: number) => {
    setClassFilter(classId);
    setTab('students');
  };

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'التحليلات', href: '/analyses' }, { label: 'تحليل نتائج الفصل' }]}
        title="تحليل نتائج الفصل"
        subtitle="الإحصائيات من المؤسسة إلى التلميذ، والتشخيصات مع سببها، لكل فصل وللسنة."
        actions={
          <>
            {data && data.history.length > 0 && (
              <SnapshotHistoryModalButton
                history={data.history}
                subtitle="اللقطات التاريخية المحفوظة لتحليل نتائج الفصل"
                headers={['تاريخ الحفظ', 'التعداد', 'المعدل', 'نسبة النجاح', 'التشخيصات']}
                diffNode={
                  data.diffWithPrevious && (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs text-slate-700">
                      <span className="font-medium text-slate-500">الفرق عن النسخة السابقة:</span>
                      <span className="font-semibold">المعدل {fmtDelta(data.diffWithPrevious.averageDelta)}</span>
                      <span className="font-semibold">
                        النجاح {data.diffWithPrevious.passRateDelta === null ? '—' : `${fmtDelta(data.diffWithPrevious.passRateDelta)}%`}
                      </span>
                      <span className="font-semibold">التعداد {fmtIntDelta(data.diffWithPrevious.headcountDelta)}</span>
                      <span>
                        التشخيصات: +{data.diffWithPrevious.addedFindings} / -{data.diffWithPrevious.removedFindings}
                      </span>
                    </div>
                  )
                }
                renderRow={(item) => (
                  <>
                    <td className="py-2 pe-3 font-medium text-slate-800">{fmtDateTime(item.savedAt)}</td>
                    <td className="py-2 pe-3 tabular-nums">{item.headcount}</td>
                    <td className="py-2 pe-3 font-semibold tabular-nums">{fmtStat(item.average)}</td>
                    <td className="py-2 pe-3 font-semibold text-emerald-700 tabular-nums">{pctStat(item.passRate)}</td>
                    <td className="py-2 tabular-nums">{item.findingsCount}</td>
                  </>
                )}
              />
            )}
            <Button variant="outline" onClick={exportExcel} disabled={!result || busy} className="h-9 gap-1.5 rounded-xl text-xs">
              <FileSpreadsheet className="size-3.5" aria-hidden="true" />
              <span>تصدير Excel</span>
            </Button>
            {result && (
              <Link
                href={(() => {
                  const ids = [
                    ...new Set(
                      result.findings
                        .filter((f) => f.target.kind === 'STUDENT' && typeof f.target.id === 'number')
                        .map((f) => Number(f.target.id)),
                    ),
                  ].slice(0, 100);
                  return ids.length > 0
                    ? `/orientation/review-cards?studentIds=${ids.join(',')}`
                    : '/orientation/review-cards';
                })()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <span>بطاقات المراجعة</span>
              </Link>
            )}
            {data?.saved && (
              <Link
                href={studioUrl(
                  'term-analysis-report',
                  `/analyses/term-analysis/report?term=${term}`,
                  `تقرير تحليل نتائج ${TERM_KEY_AR[term]}`,
                  `/analyses/term-analysis?term=${term}`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <Printer className="size-3.5" aria-hidden="true" />
                <span>طباعة التقرير الرسمي</span>
              </Link>
            )}
            <Button
              onClick={save}
              disabled={!result || busy || historyOnly}
              className="h-9 gap-2 rounded-xl bg-[#1E293B] text-white hover:bg-[#0F172A] text-xs"
            >
              <Save className="size-4" aria-hidden="true" />
              <span>حفظ النتيجة</span>
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedSwitch value={term} options={TERM_OPTIONS} onChange={handleTermChange} ariaLabel="اختيار الفصل" />
          {rawResult && rawResult.levels.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">المستوى:</span>
              <select
                aria-label="تصفية حسب المستوى"
                value={levelFilter}
                onChange={(e) => handleLevelChange(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">كل المستويات ({rawResult.establishment.headcount} تلميذ)</option>
                {rawResult.levels.map((l) => (
                  <option key={l.levelCode} value={l.levelCode}>
                    {formatLevelAr(l.levelCode)} ({l.headcount} تلميذ)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {levelFilter !== 'ALL' && (
            <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
              نطاق العرض: {formatLevelAr(levelFilter)}
            </span>
          )}
          <Button
            type="button"
            onClick={() => void analyze()}
            disabled={loading || running || busy || blocked}
            variant={result ? 'outline' : 'default'}
            className={cn(
              'h-9 gap-1.5 rounded-xl text-xs',
              result && 'border-slate-200 bg-slate-50/80 hover:bg-slate-100 text-slate-800',
            )}
          >
            {result ? (
              <RefreshCw className={cn('size-3.5', running && 'animate-spin')} aria-hidden="true" />
            ) : (
              <Play className="size-3.5" aria-hidden="true" />
            )}
            <span>{running ? 'جاري التحليل…' : result ? 'إعادة التحليل' : 'تنفيذ التحليل'}</span>
          </Button>
        </div>
      </div>

      <ListPage.Alert message={message} onDismiss={dismissMessage} />

      {loading ? (
        <div aria-busy="true" className="space-y-3">
          <span className="sr-only">جاري تحميل التحليل…</span>
          {[0, 1, 2].map((i) => (
            <div key={i} aria-hidden="true" className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </p>
      ) : data ? (
        <div className="space-y-4">
          {data.saved?.stale && (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              تغيّرت النقاط بعد آخر حفظ — احفظ النتيجة من جديد
            </p>
          )}
          <AnalysisReadinessBanner items={data.readiness} problemAr={TERM_READINESS_AR} okAr={READY_AR} />
          {running ? (
            <div aria-busy="true" className="space-y-3">
              <span className="sr-only">جاري تنفيذ التحليل…</span>
              {[0, 1, 2].map((i) => (
                <div key={i} aria-hidden="true" className="h-16 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : result ? (
            <>
              <SummaryTiles result={result} levelFilter={levelFilter} />
              <DistributionOverviewCard result={result} levelFilter={levelFilter} />
              {data.yearOverYear && <YearOverYearCard yoy={data.yearOverYear} levelFilter={levelFilter} />}
              <AnalysisTabs tabs={tabs} value={tab} onChange={setTab} ariaLabel="تفاصيل التحليل">
                {tab === 'classes' && <GroupsTab result={result} onSelectClass={handleSelectClass} />}
                {tab === 'subjects' && <SubjectsTable subjects={result.subjects} />}
                {tab === 'students' && (
                  <StudentsTable
                    result={result}
                    classFilter={classFilter}
                    onClearClassFilter={() => setClassFilter(null)}
                  />
                )}
                {tab === 'diagnoses' && (
                  <DiagnosesPanel
                    result={result}
                    canAct={Boolean(data.saved) && !historyOnly}
                    busy={busy}
                    handledLinks={data.handledLinks}
                    createdGroups={data.createdGroups}
                    onAcceptGroup={acceptGroup}
                    onPlanInterview={planInterview}
                    onCreateFollowUp={createFollowUp}
                  />
                )}
                {tab === 'progress' && result.progress && <ProgressLists progress={result.progress} />}
              </AnalysisTabs>
            </>
          ) : !blocked ? (
            <ListPage.Card className="p-8 text-center">
              <div className="mx-auto flex max-w-md flex-col items-center gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  البيانات جاهزة لتحليل {TERM_KEY_AR[term]}
                </h2>
                <p className="text-sm text-slate-600">
                  اضغط على «تنفيذ التحليل» لعرض الإحصائيات والتشخيصات.
                </p>
                <Button
                  type="button"
                  onClick={() => void analyze()}
                  disabled={loading || running || busy}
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
    </ListPage>
  );
}

export default function TermAnalysisPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">جاري تحميل التحليل…</div>}>
      <TermAnalysisContent />
    </Suspense>
  );
}
