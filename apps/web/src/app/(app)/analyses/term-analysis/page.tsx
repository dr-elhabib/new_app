'use client';

import { Suspense } from 'react';
import { Save } from 'lucide-react';
import {
  formatClassCodeAr,
  TERM_READINESS_AR,
  type TermAnalysisResult,
  type TermKey,
  type TermReadinessCode,
} from '@oriachad/shared';
import { ReadinessList } from '@/components/analyses/ReadinessList';
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { useUrlParam } from '@/lib/use-url-param';
import { cn } from '@/lib/utils';
import { DiagnosesPanel } from './components/DiagnosesPanel';
import { ProgressLists } from './components/ProgressLists';
import { StatsTable } from './components/StatsTable';
import { StudentsTable } from './components/StudentsTable';
import { SubjectsTable } from './components/SubjectsTable';
import { SummaryTiles } from './components/SummaryTiles';
import { TERM_OPTIONS, TermSwitch } from './components/TermSwitch';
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

type TabKey = 'classes' | 'subjects' | 'students' | 'diagnoses' | 'progress';
const TABS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: 'classes', label: 'الأقسام' },
  { key: 'subjects', label: 'المواد' },
  { key: 'students', label: 'التلاميذ' },
  { key: 'diagnoses', label: 'التشخيصات' },
  { key: 'progress', label: 'التطور' },
];

const toTerm = (value: string): TermKey => TERM_OPTIONS.find((t) => t.key === value)?.key ?? 'T1';

function GroupsTab({ result }: { result: TermAnalysisResult }) {
  return (
    <div className="space-y-4">
      <StatsTable captionAr="المؤسسة" rows={[{ key: 'school', labelAr: 'المؤسسة', stats: result.establishment }]} />
      <StatsTable
        captionAr="المستويات"
        rows={result.levels.map((l) => ({ key: l.levelCode, labelAr: l.levelCode, stats: l }))}
      />
      <StatsTable
        captionAr="الشعب"
        showRank
        rows={result.streams.map((s) => ({
          key: `${s.levelCode}-${s.streamCode}`,
          labelAr: `${s.streamCode} (${s.levelCode})`,
          stats: s,
          rank: s.rankInLevel,
        }))}
      />
      <StatsTable
        captionAr="الأقسام"
        showRank
        rows={result.classes.map((c) => ({
          key: String(c.classId),
          labelAr: formatClassCodeAr(c.code),
          stats: c,
          rank: c.rankInLevel,
        }))}
      />
    </div>
  );
}

function TermAnalysisContent() {
  const [termParam, setTerm] = useUrlParam('term', 'T1');
  const [tabParam, setTab] = useUrlParam('tab', 'classes');
  const term = toTerm(termParam);
  const { data, loading, error, busy, message, dismissMessage, save, acceptGroup, planInterview } =
    useTermAnalysis(term);

  const result = data?.result ?? null;
  const historyOnly = data?.readiness.some((r) => r.code === 'PAST_YEAR_HISTORY_ONLY') ?? false;
  const tabs = TABS.filter((t) => t.key !== 'progress' || result?.progress);
  const tab = tabs.find((t) => t.key === tabParam)?.key ?? 'classes';

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'التحليلات', href: '/analyses' }, { label: 'تحليل نتائج الفصل' }]}
        title="تحليل نتائج الفصل"
        subtitle="الإحصائيات من المؤسسة إلى التلميذ، والتشخيصات مع سببها، لكل فصل وللسنة."
        actions={
          <>
            <TermSwitch value={term} onChange={setTerm} />
            <Button onClick={save} disabled={!result || busy || historyOnly} className="h-9 gap-2 text-xs">
              <Save className="size-4" aria-hidden="true" />
              <span>حفظ النتيجة</span>
            </Button>
          </>
        }
      />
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
          <ReadinessList items={data.readiness} problemAr={TERM_READINESS_AR} okAr={READY_AR} />
          {result && (
            <>
              <SummaryTiles result={result} />
              <ListPage.Card>
                <div role="tablist" aria-label="تفاصيل التحليل" className="flex flex-wrap gap-1 border-b border-slate-100 p-2">
                  {tabs.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={tab === t.key}
                      onClick={() => setTab(t.key)}
                      className={cn(
                        'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                        tab === t.key ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-50',
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div role="tabpanel" className="p-4">
                  {tab === 'classes' && <GroupsTab result={result} />}
                  {tab === 'subjects' && <SubjectsTable subjects={result.subjects} />}
                  {tab === 'students' && <StudentsTable result={result} />}
                  {tab === 'diagnoses' && (
                    <DiagnosesPanel
                      result={result}
                      canAct={Boolean(data.saved) && !historyOnly}
                      busy={busy}
                      onAcceptGroup={acceptGroup}
                      onPlanInterview={planInterview}
                    />
                  )}
                  {tab === 'progress' && result.progress && <ProgressLists progress={result.progress} />}
                </div>
              </ListPage.Card>
            </>
          )}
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
