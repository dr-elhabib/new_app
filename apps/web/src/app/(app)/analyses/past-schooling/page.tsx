'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  GraduationCap,
  Play,
  Printer,
  RefreshCw,
  Save,
  Search,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  type Finding,
  type PastSchoolingResponse,
  READINESS_AR,
  readinessBlocks,
  type ReadinessItem,
  RULE_TARGET_AR,
  type RuleTarget,
} from '@oriachad/shared';
import { ListPage, ListPageKpiCard, ListPageKpiRow } from '@/components/list-page';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { studioUrl } from '@/lib/studio-url';
import { cn } from '@/lib/utils';
import { AnalysisReadinessBanner } from '@/components/analyses/AnalysisReadinessBanner';
import { PastSchoolingDistributionCard } from './components/PastSchoolingDistributionCard';
import { analysesService } from '@/services/analyses.service';

const OK_AR: Record<ReadinessItem['code'], string> = {
  NO_PREVIOUS_YEAR: 'السنة الدراسية السابقة موجودة',
  NO_CURRENT_ENROLLMENTS: 'التلاميذ مسجلون هذه السنة',
  NO_LAST_YEAR_GRADES: 'نتائج السنة الماضية مستوردة',
  NO_RULES: 'شروط التحليل محددة',
  STUDENTS_WITHOUT_LAST_YEAR_DATA: 'لكل التلاميذ نتائج في السنة الماضية',
  NO_PROFESSOR_ASSIGNMENTS_LAST_YEAR: 'إسنادات الأساتذة للسنة الماضية موجودة',
  PAST_YEAR_HISTORY_ONLY: READINESS_AR.PAST_YEAR_HISTORY_ONLY,
};

const TARGET_TABS: RuleTarget[] = ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'SUBJECT', 'PROFESSOR'];
type TabKey = 'DIAGNOSES' | RuleTarget;

interface FindingListItem {
  id: string;
  targetLabel: string;
  diagnosisTitle: string;
  whyAr: string;
}

const FINDING_COLUMNS: DataTableColumn<FindingListItem>[] = [
  {
    key: 'targetLabel',
    header: 'المعني',
    render: (item) => <span className="font-semibold text-slate-800">{item.targetLabel}</span>,
  },
  {
    key: 'diagnosisTitle',
    header: 'التشخيص',
    render: (item) => (
      <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-800">
        {item.diagnosisTitle}
      </span>
    ),
  },
  {
    key: 'whyAr',
    header: 'السبب / المؤشر',
    render: (item) => <span className="text-xs text-slate-600">{item.whyAr}</span>,
  },
];

export default function PastSchoolingPage() {
  const router = useRouter();
  const [data, setData] = useState<PastSchoolingResponse | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('STUDENT');
  const [computing, setComputing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [running, setRunning] = useState(false);
  const [pendingGroupRuleId, setPendingGroupRuleId] = useState<number | null>(null);
  const [pendingInterview, setPendingInterview] = useState<{
    ruleId: number;
    studentId: number;
    studentName: string;
  } | null>(null);

  const handleComputeCards = async () => {
    setComputing(true);
    try {
      const res = await analysesService.computeCards();
      const timeStr = res.computedAt ? new Date(res.computedAt).toLocaleTimeString('ar-DZ') : '';
      setSaved(true);
      setMsg({
        type: 'ok',
        text: `تم حفظ نتائج بطاقات التحليل بنجاح ${timeStr ? `(${timeStr})` : ''}.`,
      });
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذر حفظ نتائج التحليل.' });
    } finally {
      setComputing(false);
    }
  };

  const load = useCallback(
    (execute = false) => {
      if (execute) setRunning(true);
      analysesService
        .pastSchooling({ q: searchQuery, run: execute })
        .then(setData)
        .catch((e: unknown) =>
          setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
        )
        .finally(() => {
          if (execute) setRunning(false);
        });
    },
    [searchQuery],
  );

  useEffect(() => {
    // Initial load checks data readiness only without automatic analysis execution
    load(false);
  }, [load]);

  const handleExecuteAnalysis = () => {
    setSaved(false);
    load(true);
  };

  const isReady = useMemo(() => Boolean(data && !readinessBlocks(data.readiness)), [data]);
  const result = data?.result ?? null;
  const isSaved = saved || Boolean(data?.computedAt);
  const ruleText = useMemo(() => new Map((data?.rules ?? []).map((r) => [r.id, r.textAr])), [data]);

  const byTarget = useMemo(() => {
    const m = new Map<RuleTarget, Finding[]>();
    for (const f of result?.findings ?? []) {
      m.set(f.target.kind, [...(m.get(f.target.kind) ?? []), f]);
    }
    return m;
  }, [result]);

  const matchedStudents = new Set((byTarget.get('STUDENT') ?? []).map((f) => f.target.id)).size;

  const createGroup = async (ruleId: number) => {
    try {
      const g = await analysesService.groupFromRule({ ruleId });
      setData((prev) =>
        prev
          ? { ...prev, createdGroups: { ...(prev.createdGroups ?? {}), [String(ruleId)]: g.id } }
          : prev,
      );
      setMsg({ type: 'ok', text: `تم إنشاء الفوج «${g.nameAr}».` });
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّر إنشاء الفوج.' });
    }
  };

  const planInterview = async (ruleId: number, studentId: number) => {
    try {
      const iv = await analysesService.interviewFromRule({ ruleId, studentId });
      router.push(`/casework/interviews/${iv.id}`);
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّر تخطيط المقابلة.' });
    }
  };

  const tabs: ReadonlyArray<{ key: TabKey; label: string; count: number }> = [
    ...TARGET_TABS.map((t) => ({
      key: t as TabKey,
      label: RULE_TARGET_AR[t],
      count: (byTarget.get(t) ?? []).length,
    })),
    {
      key: 'DIAGNOSES',
      label: 'حسب التشخيص',
      count: result?.byDiagnosis.length ?? 0,
    },
  ];

  const activeTargetItems: FindingListItem[] =
    activeTab !== 'DIAGNOSES'
      ? (byTarget.get(activeTab) ?? []).map((f, i) => ({
          id: `${activeTab}-${f.target.id}-${i}`,
          targetLabel: f.target.labelAr,
          diagnosisTitle: f.diagnosis.titleAr,
          whyAr: f.whyAr,
        }))
      : [];

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'التحليلات', href: '/analyses' }, { label: 'الماضي الدراسي' }]}
        title="الماضي الدراسي"
        subtitle="تحليل نتائج السنة الدراسية السابقة، واكتشاف الصعوبات والأفواج الإرشادية المقترحة."
        actions={
          result ? (
            <>
              {isSaved && (
                <Link
                  href={studioUrl(
                    'past-schooling-report',
                    '/analyses/past-schooling/report',
                    'تقرير تحليل نتائج الماضي الدراسي',
                    '/analyses/past-schooling',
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
                type="button"
                onClick={handleComputeCards}
                disabled={computing}
                className="h-9 gap-2 rounded-xl bg-[#1E293B] text-white hover:bg-[#0F172A] text-xs"
              >
                <Save className="size-4" aria-hidden="true" />
                <span>{computing ? 'جاري الحفظ…' : 'حفظ النتيجة'}</span>
              </Button>
            </>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="relative">
          <Search
            className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في المعنيين والتشخيصات والنتائج…"
            aria-label="بحث في الماضي الدراسي"
            className="h-9 w-64 sm:w-80 rounded-xl border border-slate-200 bg-white pe-8 ps-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={handleExecuteAnalysis}
            disabled={running || !isReady}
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
            <span>
              {running
                ? 'جاري التحليل…'
                : result
                  ? 'إعادة التحليل'
                  : 'تنفيذ التحليل'}
            </span>
          </Button>
        </div>
      </div>

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      {data && <AnalysisReadinessBanner items={data.readiness} problemAr={READINESS_AR} okAr={OK_AR} />}

      {!result && isReady && (
        <ListPage.Card className="p-8 text-center">
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <h2 className="text-base font-bold text-slate-900">البيانات جاهزة لتنفيذ التحليل</h2>
            <p className="text-sm text-slate-600">
              تم التحقق من جاهزية السنة الدراسية السابقة، نقاط التلاميذ المسجلين، وقواعد التحليل. اضغط على الزر أدناه لتنفيذ التحليل واستخراج النتائج والأفواج المقترحة.
            </p>
            <Button
              type="button"
              onClick={handleExecuteAnalysis}
              disabled={running}
              className="mt-1 h-9 gap-2 rounded-xl text-xs"
            >
              <Play className="size-3.5" aria-hidden="true" />
              <span>{running ? 'جاري التحليل…' : 'بدء التحليل'}</span>
            </Button>
          </div>
        </ListPage.Card>
      )}

      {!result && !isReady && data && (
        <ListPage.Card className="p-8 text-center">
          <div className="mx-auto flex max-w-md flex-col items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">البيانات غير جاهزة لتنفيذ التحليل</h2>
            <p className="text-sm text-slate-600">
              يرجى مراجعة عناصر الجاهزية أعلاه واستكمال البيانات المطلوبة (مثل استيراد علامات السنة السابقة) ليتاح زر تنفيذ التحليل.
            </p>
          </div>
        </ListPage.Card>
      )}

      {result && (
        <div className="space-y-4">
          <ListPageKpiRow columns={4}>
            <ListPageKpiCard
              label="تلاميذ معنيون"
              value={matchedStudents}
              tone="sky"
              icon={<Users className="size-4" aria-hidden="true" />}
            />
            <ListPageKpiCard
              label="بلا نتائج السنة الماضية"
              value={result.noData.studentIds.length}
              tone="amber"
              icon={<AlertCircle className="size-4" aria-hidden="true" />}
            />
            <ListPageKpiCard
              label="أقسام معنية"
              value={(byTarget.get('CLASS') ?? []).length}
              icon={<GraduationCap className="size-4" aria-hidden="true" />}
            />
            <ListPageKpiCard
              label="تشخيصات"
              value={result.byDiagnosis.length}
              tone="violet"
              icon={<Stethoscope className="size-4" aria-hidden="true" />}
            />
          </ListPageKpiRow>

          <PastSchoolingDistributionCard result={result} matchedStudents={matchedStudents} />

          <ListPage.Card>
            <div role="tablist" aria-label="نتائج الماضي الدراسي" className="flex flex-wrap gap-1 border-b border-slate-100 px-3 pt-2">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.key}
                  onClick={() => setActiveTab(t.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors',
                    activeTab === t.key
                      ? 'border-[#1E293B] text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800',
                  )}
                >
                  <span>{t.label}</span>
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 tabular-nums">
                    {t.count}
                  </span>
                </button>
              ))}
            </div>

            <div role="tabpanel" className="p-4">
              {activeTab === 'DIAGNOSES' ? (
                <div className="space-y-4">
                  {result.byDiagnosis.length === 0 && (
                    <p className="py-6 text-center text-sm text-slate-500">لا يطابق أي تلميذ شروط التشخيصات.</p>
                  )}
                  {result.byDiagnosis.map((d) => {
                    const proposals = result.proposedGroups.filter(
                      (g) => g.diagnosisId === d.diagnosis.id,
                    );
                    return (
                      <details
                        key={d.diagnosis.id}
                        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white"
                        open
                      >
                        <summary className="cursor-pointer bg-slate-50/70 px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100/70 transition-colors">
                          <span>{d.diagnosis.titleAr}</span>
                          <span className="ms-1.5 text-xs font-normal text-slate-500">
                            · {d.students.length} تلميذ
                          </span>
                        </summary>
                        <div className="space-y-4 p-4">
                          {d.diagnosis.supports.length > 0 && (
                            <div className="text-xs text-slate-600">
                              <span className="font-semibold text-slate-800">أساليب الدعم: </span>
                              {d.diagnosis.supports.map((s) => s.titleAr).join('، ')}
                            </div>
                          )}
                          {proposals.map((g) => {
                            const createdGroupId = data?.createdGroups?.[String(g.ruleId)];
                            return (
                              <div
                                key={g.ruleId}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs"
                              >
                                <div>
                                  <span className="font-semibold text-slate-800">
                                    فوج مقترح ({g.studentIds.length} تلميذ):{' '}
                                  </span>
                                  <span className="font-mono text-slate-600" dir="rtl">
                                    {ruleText.get(g.ruleId)}
                                  </span>
                                </div>
                                {createdGroupId ? (
                                  <Link
                                    href={`/casework/groups/${createdGroupId}`}
                                    className="inline-flex h-7 items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                  >
                                    عرض المجموعة
                                  </Link>
                                ) : (
                                  <Button
                                    type="button"
                                    onClick={() => setPendingGroupRuleId(g.ruleId)}
                                    className="h-7 rounded-lg bg-[#1E293B] px-3 text-xs text-white hover:bg-[#0F172A]"
                                  >
                                    إنشاء الفوج
                                  </Button>
                                )}
                              </div>
                            );
                          })}
                          <ul className="divide-y divide-slate-100 text-xs">
                            {d.students.map((s) => {
                              const ruleId = result.findings.find(
                                (f) =>
                                  f.target.kind === 'STUDENT' &&
                                  f.target.id === s.studentId &&
                                  f.diagnosis.id === d.diagnosis.id,
                              )?.ruleId;
                              return (
                                <li
                                  key={s.studentId}
                                  className="flex flex-wrap items-start justify-between gap-2 py-2.5"
                                >
                                  <div>
                                    <div className="font-semibold text-slate-800">{s.nameAr}</div>
                                    {s.whyAr.map((w, i) => (
                                      <div key={i} className="text-slate-600">
                                        {w}
                                      </div>
                                    ))}
                                  </div>
                                  {ruleId && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingInterview({
                                          ruleId,
                                          studentId: s.studentId,
                                          studentName: s.nameAr,
                                        })
                                      }
                                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                                    >
                                      تخطيط مقابلة
                                    </button>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                          {d.others.length > 0 && (
                            <ul className="space-y-1 border-t border-slate-100 pt-2 text-xs">
                              {d.others.map((f, i) => (
                                <li key={i}>
                                  <span className="font-semibold text-slate-800">
                                    {RULE_TARGET_AR[f.target.kind]} {f.target.labelAr}
                                  </span>
                                  <span className="text-slate-600"> — {f.whyAr}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </details>
                    );
                  })}
                </div>
              ) : (
                <DataTable
                  caption={RULE_TARGET_AR[activeTab]}
                  columns={FINDING_COLUMNS}
                  rows={activeTargetItems}
                  rowKey={(item) => item.id}
                />
              )}
            </div>
          </ListPage.Card>
        </div>
      )}

      <OdooConfirmDialog
        open={pendingGroupRuleId !== null}
        onOpenChange={(open) => !open && setPendingGroupRuleId(null)}
        variant="primary"
        title="إنشاء فوج إرشاد"
        description="هل أنت متأكد من رغبتك في إنشاء فوج إرشاد جديد بناءً على هذه القاعدة؟"
        confirmLabel="تأكيد الإنشاء"
        onConfirm={async () => {
          if (pendingGroupRuleId !== null) {
            await createGroup(pendingGroupRuleId);
          }
        }}
      />

      <OdooConfirmDialog
        open={pendingInterview !== null}
        onOpenChange={(open) => !open && setPendingInterview(null)}
        variant="primary"
        title="تخطيط مقابلة"
        description={`هل أنت متأكد من رغبتك في تخطيط مقابلة جديدة للتلميذ "${pendingInterview?.studentName ?? ''}"؟`}
        confirmLabel="تأكيد التخطيط"
        onConfirm={async () => {
          if (pendingInterview) {
            await planInterview(pendingInterview.ruleId, pendingInterview.studentId);
          }
        }}
      />
    </ListPage>
  );
}
