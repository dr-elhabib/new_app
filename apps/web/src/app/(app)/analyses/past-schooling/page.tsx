'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  type Finding,
  type GroupView,
  type InterviewView,
  type PastSchoolingResponse,
  RULE_TARGET_AR,
  type RuleTarget,
} from '@oriachad/shared';
import { ReadinessBlock } from '@/components/analyses/ReadinessBlock';
import { apiFetch } from '@/lib/api';

const TABS: RuleTarget[] = ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'SUBJECT', 'PROFESSOR'];

export default function PastSchoolingPage() {
  const router = useRouter();
  const [data, setData] = useState<PastSchoolingResponse | null>(null);
  const [tab, setTab] = useState<RuleTarget>('STUDENT');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(() => {
    apiFetch<PastSchoolingResponse>('/analyses/past-schooling')
      .then(setData)
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
      );
  }, []);

  useEffect(load, [load]);

  const result = data?.result ?? null;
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
      const g = await apiFetch<GroupView>('/analyses/past-schooling/groups', {
        method: 'POST',
        body: JSON.stringify({ ruleId }),
      });
      router.push(`/casework/groups/${g.id}`);
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّر إنشاء الفوج.' });
    }
  };

  const planInterview = async (ruleId: number, studentId: number) => {
    try {
      const iv = await apiFetch<InterviewView>('/analyses/past-schooling/interviews', {
        method: 'POST',
        body: JSON.stringify({ ruleId, studentId }),
      });
      router.push(`/casework/interviews/${iv.id}`);
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّر تخطيط المقابلة.' });
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="border-b pb-4">
        <Link href="/analyses" className="text-xs underline">
          مركز التوجيه
        </Link>
        <h1 className="text-2xl font-bold mt-1">الماضي الدراسي</h1>
        <p className="text-sm text-muted-foreground mt-1">
          نتائج السنة الماضية لتلاميذ هذه السنة، مقارنة بشروط كل تشخيص.
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-md text-sm border bg-destructive/10 text-destructive">
          {msg.text}
        </div>
      )}
      {data && <ReadinessBlock items={data.readiness} />}

      {result && (
        <>
          <section aria-label="الملخص" className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="تلاميذ معنيون" value={matchedStudents} />
            <Stat label="بلا نتائج السنة الماضية" value={result.noData.studentIds.length} />
            <Stat label="أقسام معنية" value={(byTarget.get('CLASS') ?? []).length} />
            <Stat label="تشخيصات" value={result.byDiagnosis.length} />
          </section>

          <section aria-labelledby="by-diagnosis" className="space-y-3">
            <h2 id="by-diagnosis" className="text-lg font-bold">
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
                <details key={d.diagnosis.id} className="border rounded-lg bg-card" open>
                  <summary className="p-4 cursor-pointer">
                    <span className="font-semibold">{d.diagnosis.titleAr}</span>
                    <span className="text-sm text-muted-foreground">
                      {' '}
                      — {d.diagnosis.categoryAr} · {d.students.length} تلميذ
                    </span>
                  </summary>
                  <div className="px-4 pb-4 space-y-3">
                    {d.diagnosis.supports.length > 0 && (
                      <div className="text-sm">
                        <span className="font-medium">أساليب الدعم: </span>
                        {d.diagnosis.supports.map((s) => s.titleAr).join('، ')}
                      </div>
                    )}
                    {proposals.map((g) => (
                      <div
                        key={g.ruleId}
                        className="flex flex-wrap items-center gap-2 text-sm p-2 rounded bg-muted/50"
                      >
                        <span>
                          فوج مقترح ({g.studentIds.length} تلميذ):{' '}
                          <span className="font-mono" dir="rtl">
                            {ruleText.get(g.ruleId)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => createGroup(g.ruleId)}
                          className="px-2 py-1 bg-primary text-primary-foreground rounded text-xs"
                        >
                          إنشاء الفوج
                        </button>
                      </div>
                    ))}
                    <ul className="divide-y text-sm">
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
                            className="py-2 flex flex-wrap items-start justify-between gap-2"
                          >
                            <div>
                              <div className="font-medium">{s.nameAr}</div>
                              {s.whyAr.map((w, i) => (
                                <div key={i} className="text-xs text-muted-foreground">
                                  {w}
                                </div>
                              ))}
                            </div>
                            {ruleId && (
                              <button
                                type="button"
                                onClick={() => planInterview(ruleId, s.studentId)}
                                className="px-2 py-1 border rounded text-xs hover:bg-muted"
                              >
                                تخطيط مقابلة
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {d.others.length > 0 && (
                      <ul className="text-sm space-y-1">
                        {d.others.map((f, i) => (
                          <li key={i}>
                            <span className="font-medium">
                              {RULE_TARGET_AR[f.target.kind]} {f.target.labelAr}
                            </span>
                            <span className="text-xs text-muted-foreground"> — {f.whyAr}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              );
            })}
          </section>

          <section aria-labelledby="by-target" className="space-y-3">
            <h2 id="by-target" className="text-lg font-bold">
              حسب الفئة
            </h2>
            <div className="flex flex-wrap gap-1 border-b" role="tablist">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`px-3 py-2 text-sm ${tab === t ? 'border-b-2 border-primary font-semibold' : 'text-muted-foreground'}`}
                >
                  {RULE_TARGET_AR[t]} ({(byTarget.get(t) ?? []).length})
                </button>
              ))}
            </div>
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="p-2 text-start">{RULE_TARGET_AR[tab]}</th>
                  <th className="p-2 text-start">التشخيص</th>
                  <th className="p-2 text-start">السبب</th>
                </tr>
              </thead>
              <tbody>
                {(byTarget.get(tab) ?? []).map((f, i) => (
                  <tr key={i} className="border-t align-top">
                    <td className="p-2">{f.target.labelAr}</td>
                    <td className="p-2">{f.diagnosis.titleAr}</td>
                    <td className="p-2 text-xs text-muted-foreground">{f.whyAr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="p-4 border rounded-lg bg-card">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
