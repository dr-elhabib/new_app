'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, GraduationCap, Stethoscope, Users } from 'lucide-react';
import {
  type Finding,
  type PastSchoolingResponse,
  readinessBlocks,
  RULE_TARGET_AR,
  type RuleTarget,
} from '@oriachad/shared';
import { ReadinessBlock } from '@/components/analyses/ReadinessBlock';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooNotebook, type OdooNotebookTab } from '@/components/odoo/layout';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooStatButton } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { analysesService } from '@/services/analyses.service';

const TABS: RuleTarget[] = ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'SUBJECT', 'PROFESSOR'];

interface FindingListItem {
  id: string;
  targetLabel: string;
  diagnosisTitle: string;
  whyAr: string;
}

export default function PastSchoolingPage() {
  const router = useRouter();
  const [data, setData] = useState<PastSchoolingResponse | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [computing, setComputing] = useState(false);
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

  const load = useCallback((execute = false) => {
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
  }, [searchQuery]);

  useEffect(() => {
    // Initial load checks data readiness only without automatic analysis execution
    load(false);
  }, [load]);

  const handleExecuteAnalysis = () => {
    load(true);
  };

  const isReady = useMemo(() => Boolean(data && !readinessBlocks(data.readiness)), [data]);

  const result = data?.result ?? null;
  const computedAtLabel = data?.computedAt ? new Date(data.computedAt).toLocaleString('ar-DZ') : null;
  const ruleText = useMemo(() => new Map((data?.rules ?? []).map((r) => [r.id, r.textAr])), [data]);
  const byTarget = useMemo(() => {
    const m = new Map<RuleTarget, Finding[]>();
    for (const f of result?.findings ?? [])
      m.set(f.target.kind, [...(m.get(f.target.kind) ?? []), f]);
    return m;
  }, [result]);
  const matchedStudents = new Set((byTarget.get('STUDENT') ?? []).map((f) => f.target.id)).size;

  const createGroup = async (ruleId: number) => {
    try {
      const g = await analysesService.groupFromRule({ ruleId });
      router.push(`/casework/groups/${g.id}`);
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

  const columns: OdooListColumn<FindingListItem>[] = [
    {
      key: 'targetLabel',
      label: 'المعني',
      sortable: true,
      render: (_val, item) => (
        <span className="font-semibold text-foreground">{item.targetLabel}</span>
      ),
    },
    {
      key: 'diagnosisTitle',
      label: 'التشخيص',
      sortable: true,
      render: (_val, item) => (
        <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
          {item.diagnosisTitle}
        </span>
      ),
    },
    {
      key: 'whyAr',
      label: 'السبب / المؤشر',
      render: (_val, item) => (
        <span className="text-xs text-muted-foreground">{item.whyAr}</span>
      ),
    },
  ];

  const notebookTabs: OdooNotebookTab[] = TABS.map((t) => {
    const items: FindingListItem[] = (byTarget.get(t) ?? []).map((f, i) => ({
      id: `${t}-${f.target.id}-${i}`,
      targetLabel: f.target.labelAr,
      diagnosisTitle: f.diagnosis.titleAr,
      whyAr: f.whyAr,
    }));

    return {
      id: t,
      label: `${RULE_TARGET_AR[t]}`,
      badge: items.length,
      content: (
        <div className="pt-4">
          <OdooListView<FindingListItem>
            columns={columns}
            data={items}
            emptyMessage={`لا توجد نتائج مطابقة لفئة ${RULE_TARGET_AR[t]}.`}
          />
        </div>
      ),
    };
  });

  return (
    <div className="space-y-6">
      {/* 1. ControlPanel Header */}
      <ControlPanel
        breadcrumbs={[
          { label: 'مركز التوجيه', href: '/analyses' },
          { label: 'الماضي الدراسي' },
        ]}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="بحث في المعنيين والتشخيصات والنتائج..."
        primaryAction={
          result
            ? {
                label: computing ? 'جاري الحفظ…' : 'حفظ النتائج',
                onClick: handleComputeCards,
                disabled: computing,
              }
            : isReady
            ? {
                label: running ? 'جاري تنفيذ التحليل…' : 'تنفيذ التحليل',
                onClick: handleExecuteAnalysis,
                disabled: running,
              }
            : undefined
        }
        secondaryActions={
          result ? (
            <button
              type="button"
              onClick={handleExecuteAnalysis}
              disabled={running}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors disabled:opacity-50 cursor-pointer"
            >
              {running ? 'جاري التحديث…' : 'إعادة تنفيذ التحليل'}
            </button>
          ) : undefined
        }
      />

      <h1 className="sr-only">الماضي الدراسي</h1>

      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {data && <ReadinessBlock items={data.readiness} />}

      {!result && isReady && (
        <div className="p-8 sm:p-10 text-center rounded-xl border border-emerald-500/30 bg-emerald-500/5 shadow-2xs space-y-4 max-w-xl mx-auto my-6">
          <div className="text-4xl">📊</div>
          <h2 className="font-display text-lg font-bold text-foreground">
            البيانات جاهزة لتنفيذ التحليل
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-md mx-auto">
            تم التحقق من جاهزية السنة الدراسية السابقة، نقاط التلاميذ المسجلين، وقواعد التحليل. اضغط على الزر أدناه لتنفيذ التحليل واستخراج النتائج والأفواج المقترحة.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleExecuteAnalysis}
              disabled={running}
              className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {running ? 'جاري تنفيذ التحليل…' : 'تنفيذ التحليل الآن'}
            </button>
          </div>
        </div>
      )}

      {!result && !isReady && data && (
        <div className="p-8 text-center rounded-xl border border-border bg-card shadow-2xs space-y-2 max-w-lg mx-auto my-6">
          <div className="text-3xl">⚠️</div>
          <h2 className="font-semibold text-base text-foreground">
            البيانات غير جاهزة لتنفيذ التحليل
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            يرجى مراجعة عناصر الجاهزية أعلاه واستكمال البيانات المطلوبة (مثل استيراد علامات السنة السابقة) ليتاح زر تنفيذ التحليل.
          </p>
        </div>
      )}

      {result && (
        <>
          {computedAtLabel && (
            <p className="text-xs text-muted-foreground">
              آخر تنفيذ للتحليل: {computedAtLabel} — النتائج محفوظة، اضغط «إعادة تنفيذ التحليل» لتحديثها.
            </p>
          )}

          {/* Summary Stat Buttons */}
          <section aria-label="الملخص" className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <OdooStatButton
              icon={Users}
              count={matchedStudents}
              label="تلاميذ معنيون"
              variant="primary"
            />
            <OdooStatButton
              icon={AlertCircle}
              count={result.noData.studentIds.length}
              label="بلا نتائج السنة الماضية"
              variant="warning"
            />
            <OdooStatButton
              icon={GraduationCap}
              count={(byTarget.get('CLASS') ?? []).length}
              label="أقسام معنية"
              variant="default"
            />
            <OdooStatButton
              icon={Stethoscope}
              count={result.byDiagnosis.length}
              label="تشخيصات"
              variant="success"
            />
          </section>

          {/* Grouped by Diagnosis */}
          <section aria-labelledby="by-diagnosis" className="space-y-3">
            <h2 id="by-diagnosis" className="text-lg font-bold text-foreground">
              حسب التشخيص
            </h2>
            {result.byDiagnosis.length === 0 && (
              <p className="text-sm text-muted-foreground">لا يطابق أي تلميذ شروط التشخيصات.</p>
            )}
            {result.byDiagnosis.map((d) => {
              const proposals = result.proposedGroups.filter(
                (g) => g.diagnosisId === d.diagnosis.id,
              );
              return (
                <details key={d.diagnosis.id} className="border border-border rounded-xl bg-card overflow-hidden shadow-2xs" open>
                  <summary className="p-4 cursor-pointer font-medium bg-muted/30 hover:bg-muted/50 transition-colors">
                    <span className="font-bold text-foreground">{d.diagnosis.titleAr}</span>
                    <span className="text-sm text-muted-foreground">
                      {' '}— {d.diagnosis.categoryAr} · {d.students.length} تلميذ
                    </span>
                  </summary>
                  <div className="p-4 space-y-4">
                    {d.diagnosis.supports.length > 0 && (
                      <div className="text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">أساليب الدعم: </span>
                        {d.diagnosis.supports.map((s) => s.titleAr).join('، ')}
                      </div>
                    )}
                    {proposals.map((g) => (
                      <div
                        key={g.ruleId}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm p-3 rounded-lg bg-muted/40 border border-border"
                      >
                        <div>
                          <span className="font-medium text-foreground">فوج مقترح ({g.studentIds.length} تلميذ): </span>
                          <span className="font-mono text-xs text-muted-foreground" dir="rtl">
                            {ruleText.get(g.ruleId)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPendingGroupRuleId(g.ruleId)}
                          className="px-3 py-1 bg-primary text-primary-foreground rounded-md text-xs font-medium hover:bg-primary/90 transition-colors"
                        >
                          إنشاء الفوج
                        </button>
                      </div>
                    ))}
                    <ul className="divide-y divide-border text-sm">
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
                            className="py-2.5 flex flex-wrap items-start justify-between gap-2"
                          >
                            <div>
                              <div className="font-bold text-foreground">{s.nameAr}</div>
                              {s.whyAr.map((w, i) => (
                                <div key={i} className="text-xs text-muted-foreground">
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
                                className="px-2.5 py-1 border border-input rounded-md text-xs font-medium hover:bg-muted transition-colors"
                              >
                                تخطيط مقابلة
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {d.others.length > 0 && (
                      <ul className="text-sm space-y-1 pt-2 border-t border-border">
                        {d.others.map((f, i) => (
                          <li key={i} className="text-xs">
                            <span className="font-semibold text-foreground">
                              {RULE_TARGET_AR[f.target.kind]} {f.target.labelAr}
                            </span>
                            <span className="text-muted-foreground"> — {f.whyAr}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              );
            })}
          </section>

          {/* Grouped by Target via OdooNotebook */}
          <section aria-labelledby="by-target" className="space-y-3">
            <h2 id="by-target" className="text-lg font-bold text-foreground">
              حسب الفئة
            </h2>
            <div className="rounded-xl border border-border bg-card p-4 shadow-2xs">
              <OdooNotebook tabs={notebookTabs} defaultTab="STUDENT" />
            </div>
          </section>
        </>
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
    </div>
  );
}
