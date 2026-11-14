'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  type AnalysisRuleInput,
  type AnalysisRuleView,
  type Condition,
  type DiagnosisView,
  RULE_TARGET_AR,
  type RuleTarget,
} from '@oriachad/shared';
import { ConditionEditor } from '@/components/analyses/ConditionEditor';
import { apiFetch } from '@/lib/api';

const ANALYSES = [{ value: 'PAST_SCHOOLING', label: 'الماضي الدراسي' }];
const SCHOOL_TYPES = [
  { value: 'ALL', label: 'كل الأطوار' },
  { value: 'MIDDLE', label: 'المتوسط' },
  { value: 'SECONDARY', label: 'الثانوي' },
] as const;

const emptyDraft = (diagnosisId: number): AnalysisRuleInput => ({
  analysis: 'PAST_SCHOOLING',
  schoolType: 'ALL',
  target: 'STUDENT',
  combine: 'OR',
  conditions: [
    {
      metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' },
      min: { value: 10, inclusive: false },
      max: { value: 14, inclusive: true },
    },
  ],
  diagnosisId,
  proposeGroup: true,
});

/** "متى يُقترح هذا التشخيص": the analysis rules that lead to one diagnosis (2.26). */
export default function DiagnosisRulesPage() {
  const { id } = useParams<{ id: string }>();
  const diagnosisId = Number(id);
  const [diagnosis, setDiagnosis] = useState<DiagnosisView | null>(null);
  const [rules, setRules] = useState<AnalysisRuleView[]>([]);
  const [subjects, setSubjects] = useState<Array<{ code: string; nameAr: string }>>([]);
  const [draft, setDraft] = useState<AnalysisRuleInput | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [preview, setPreview] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(() => {
    apiFetch<DiagnosisView>(`/admin/diagnoses/${diagnosisId}`)
      .then(setDiagnosis)
      .catch(() => undefined);
    apiFetch<AnalysisRuleView[]>(`/admin/analysis-rules?diagnosisId=${diagnosisId}`)
      .then(setRules)
      .catch((e: unknown) =>
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'فشل التحميل.' }),
      );
  }, [diagnosisId]);

  useEffect(() => {
    load();
    apiFetch<Array<{ code: string; nameAr: string }>>('/admin/analysis-rules/subjects')
      .then(setSubjects)
      .catch(() => undefined);
  }, [load]);

  // Live text form of the draft, from the server's formatter.
  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(() => {
      apiFetch<{ textAr: string }>('/admin/analysis-rules/preview', {
        method: 'POST',
        body: JSON.stringify(draft),
      })
        .then((r) => setPreview(r.textAr))
        .catch(() => setPreview('شرط غير صالح: تحقق من الحدود.'));
    }, 300);
    return () => clearTimeout(timer);
  }, [draft]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    try {
      await apiFetch(editingId ? `/admin/analysis-rules/${editingId}` : '/admin/analysis-rules', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(draft),
      });
      setDraft(null);
      setEditingId(null);
      setMsg({ type: 'ok', text: 'حُفظ الشرط.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'تعذّر الحفظ.' });
    }
  };

  const edit = (r: AnalysisRuleView) => {
    setEditingId(r.id);
    setDraft({
      analysis: r.analysis,
      schoolType: r.schoolType,
      target: r.target,
      combine: r.combine,
      conditions: r.conditions,
      diagnosisId: r.diagnosisId,
      proposeGroup: r.proposeGroup,
    });
  };

  const archive = async (ruleId: number) => {
    if (!confirm('أرشفة هذا الشرط؟')) return;
    await apiFetch(`/admin/analysis-rules/${ruleId}/archive`, { method: 'POST' });
    load();
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div className="border-b pb-4">
        <Link href="/admin/diagnoses" className="text-xs underline">
          دليل التشخيص
        </Link>
        <h1 className="text-2xl font-bold mt-1">متى يُقترح هذا التشخيص</h1>
        {diagnosis && (
          <p className="text-sm text-muted-foreground mt-1">
            {diagnosis.categoryAr} — {diagnosis.titleAr}
          </p>
        )}
      </div>

      {msg && (
        <div
          className={`p-3 rounded-md text-sm border ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-destructive/10 text-destructive border-destructive/20'}`}
        >
          {msg.text}
        </div>
      )}

      {rules.length === 0 && !draft && (
        <p className="p-8 text-center text-sm text-muted-foreground border border-dashed rounded-md">
          لا توجد شروط بعد: لن يُقترح هذا التشخيص في أي تحليل.
        </p>
      )}

      <ul className="space-y-2">
        {rules.map((r) => (
          <li
            key={r.id}
            className="p-4 border rounded-lg bg-card flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <div className="font-mono text-sm" dir="rtl">
                {r.textAr}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {ANALYSES.find((a) => a.value === r.analysis)?.label ?? r.analysis} ·{' '}
                {RULE_TARGET_AR[r.target]} ·{' '}
                {SCHOOL_TYPES.find((s) => s.value === r.schoolType)?.label}
                {r.proposeGroup && ' · يقترح فوجًا'}
              </div>
            </div>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => edit(r)}
                className="px-2 py-1 border rounded hover:bg-muted"
              >
                تعديل
              </button>
              <button
                type="button"
                onClick={() => archive(r.id)}
                className="px-2 py-1 text-destructive hover:bg-destructive/10 rounded"
              >
                أرشفة
              </button>
            </div>
          </li>
        ))}
      </ul>

      {draft ? (
        <form onSubmit={save} className="p-5 border rounded-lg bg-card space-y-4 text-sm">
          <h2 className="font-bold">{editingId ? 'تعديل الشرط' : 'شرط جديد'}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label>
              التحليل
              <select
                value={draft.analysis}
                onChange={(e) => setDraft({ ...draft, analysis: e.target.value })}
                className="block w-full mt-1 border rounded p-2 bg-background"
              >
                {ANALYSES.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              يُطبّق على
              <select
                value={draft.target}
                onChange={(e) => setDraft({ ...draft, target: e.target.value as RuleTarget })}
                className="block w-full mt-1 border rounded p-2 bg-background"
              >
                {Object.entries(RULE_TARGET_AR).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              الطور
              <select
                value={draft.schoolType}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    schoolType: e.target.value as AnalysisRuleInput['schoolType'],
                  })
                }
                className="block w-full mt-1 border rounded p-2 bg-background"
              >
                {SCHOOL_TYPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <fieldset className="flex gap-4">
            <legend className="sr-only">ربط الشروط</legend>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                checked={draft.combine === 'OR'}
                onChange={() => setDraft({ ...draft, combine: 'OR' })}
              />{' '}
              يكفي شرط واحد (أو)
            </label>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                checked={draft.combine === 'AND'}
                onChange={() => setDraft({ ...draft, combine: 'AND' })}
              />{' '}
              كل الشروط (و)
            </label>
          </fieldset>
          <ConditionEditor
            conditions={draft.conditions}
            subjects={subjects}
            onChange={(conditions: Condition[]) => setDraft({ ...draft, conditions })}
          />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.proposeGroup}
              disabled={draft.target !== 'STUDENT'}
              onChange={(e) => setDraft({ ...draft, proposeGroup: e.target.checked })}
            />
            اقتراح فوج إرشاد للتلاميذ المعنيين
          </label>
          <p className="p-2 rounded bg-muted font-mono" dir="rtl">
            {preview}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setEditingId(null);
              }}
              className="px-3 py-1.5 border rounded"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 bg-primary text-primary-foreground rounded"
            >
              حفظ
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setDraft(emptyDraft(diagnosisId))}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
        >
          + شرط جديد
        </button>
      )}
    </div>
  );
}
