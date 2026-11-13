'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  type CardStepKind,
  checkStepDependencies,
  type TechnicalCardDetail,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { originBadge } from '../origin-badge';

const STEP_KINDS: Array<{ value: CardStepKind; label: string }> = [
  { value: 'MANUAL', label: 'إجراء يدوي' },
  { value: 'SCREEN_LINK', label: 'فتح شاشة' },
  { value: 'DOWNLOAD', label: 'تحميل ملف' },
  { value: 'OPEN_ANALYSIS', label: 'فتح التحليل' },
  { value: 'CHECK', label: 'تحقق تلقائي' },
  { value: 'LESSON_PLAN', label: 'مخطط حصة' },
];

interface StepRow {
  position: number;
  titleAr: string;
  kind: CardStepKind;
  target: string | null;
  dependsOnPositions: number[];
  /** OWN = added by the adviser (shown with a mark); REFERENCE = from the reference card. */
  origin: 'REFERENCE' | 'OWN';
}

export default function AdviserCardPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [card, setCard] = useState<TechnicalCardDetail | null>(null);
  const [titleAr, setTitleAr] = useState('');
  const [plannedStart, setPlannedStart] = useState('');
  const [plannedEnd, setPlannedEnd] = useState('');
  const [steps, setSteps] = useState<StepRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showReset, setShowReset] = useState(false);

  const apply = (c: TechnicalCardDetail) => {
    setCard(c);
    setTitleAr(c.titleAr);
    setPlannedStart(c.plannedStart ?? '');
    setPlannedEnd(c.plannedEnd ?? '');
    setSteps(
      c.steps.map((s) => ({
        position: s.position,
        titleAr: s.titleAr,
        kind: s.kind,
        target: s.target,
        dependsOnPositions: s.dependsOnPositions,
        origin: s.origin,
      })),
    );
  };

  const load = useCallback(() => {
    apiFetch<TechnicalCardDetail>(`/cards/${id}`)
      .then(apply)
      .catch((err: unknown) =>
        setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل تحميل البطاقة.' }),
      );
  }, [id]);

  useEffect(load, [load]);

  const updateStep = (idx: number, patch: Partial<StepRow>) =>
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));

  const addStep = () =>
    setSteps((prev) => [
      ...prev,
      {
        position: prev.length + 1,
        titleAr: '',
        kind: 'MANUAL',
        target: null,
        dependsOnPositions: [],
        origin: 'OWN',
      },
    ]);

  const removeStep = (idx: number) =>
    setSteps((prev) => {
      const removed = prev[idx]!.position;
      return prev
        .filter((_, i) => i !== idx)
        .map((s, i) => ({
          ...s,
          position: i + 1,
          dependsOnPositions: s.dependsOnPositions
            .filter((p) => p !== removed)
            .map((p) => (p > removed ? p - 1 : p)),
        }));
    });

  const toggleDep = (idx: number, pos: number) => {
    const deps = steps[idx]!.dependsOnPositions;
    updateStep(idx, {
      dependsOnPositions: deps.includes(pos)
        ? deps.filter((p) => p !== pos)
        : [...deps, pos].sort((a, b) => a - b),
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const dep = checkStepDependencies(steps);
    if (!dep.ok) {
      setMsg({
        type: 'err',
        text:
          dep.code === 'STEP_CYCLE'
            ? `تعارض دائري في الخطوة رقم ${dep.position}`
            : `الخطوة رقم ${dep.position} تعتمد على خطوة غير موجودة`,
      });
      return;
    }
    setSaving(true);
    try {
      const updated = await apiFetch<TechnicalCardDetail>(`/cards/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          titleAr,
          plannedStart: plannedStart || null,
          plannedEnd: plannedEnd || null,
          steps: steps.map(({ origin: _origin, ...s }) => ({ ...s, target: s.target || null })),
        }),
      });
      apply(updated);
      setMsg({ type: 'ok', text: 'تم حفظ البطاقة.' });
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل حفظ البطاقة.' });
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setShowReset(false);
    try {
      await apiFetch(`/cards/${id}/reset-to-reference`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'أُعيدت البطاقة إلى النسخة المرجعية.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'تعذّرت الإعادة.' });
    }
  };

  const archive = async () => {
    if (!confirm('أرشفة هذه البطاقة؟')) return;
    try {
      await apiFetch(`/cards/${id}/archive`, { method: 'POST' });
      router.push('/cards');
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشلت الأرشفة.' });
    }
  };

  if (!card) {
    return (
      <div className="p-12 text-center text-muted-foreground text-sm">
        {msg?.text ?? 'جاري تحميل البطاقة...'}
      </div>
    );
  }

  const badge = originBadge(card);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${badge.className}`}>
              {badge.label}
            </span>
            {card.updateAvailable && (
              <span className="px-2 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800">
                تحديث متوفر
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold">{card.titleAr}</h1>
          {card.origin === 'REFERENCE' && card.sourceVersion !== null && (
            <p className="text-sm text-muted-foreground">
              نسختك مبنية على الإصدار v{card.sourceVersion}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {card.origin === 'REFERENCE' && (
            <button
              type="button"
              onClick={() => setShowReset(true)}
              className="px-3 py-1.5 border rounded text-sm hover:bg-muted"
            >
              إعادة إلى المرجعية
            </button>
          )}
          <button
            type="button"
            onClick={archive}
            className="px-3 py-1.5 border rounded text-sm text-destructive hover:bg-destructive/10"
          >
            أرشفة
          </button>
          <Link href="/cards" className="px-3 py-1.5 border rounded text-sm hover:bg-muted">
            العودة
          </Link>
        </div>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-md text-sm border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}
        >
          {msg.text}
        </div>
      )}

      {showReset && (
        <div role="dialog" aria-modal="true" className="p-5 border rounded-lg bg-card space-y-3">
          <h2 className="font-bold">إعادة البطاقة إلى النسخة المرجعية؟</h2>
          <p className="text-sm text-muted-foreground">
            ستُستبدل عناوين خطواتك وتعديلاتك بخطوات أحدث إصدار منشور. لا يمكن التراجع.
          </p>
          {card.changelog.length > 0 && (
            <ul className="text-sm space-y-1 border-t pt-2">
              {card.changelog.map((c) => (
                <li key={c.version}>
                  <span className="font-mono">v{c.version}</span> — {c.noteAr}
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowReset(false)}
              className="px-3 py-1.5 border rounded text-sm hover:bg-muted"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={reset}
              className="px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm"
            >
              تأكيد الإعادة
            </button>
          </div>
        </div>
      )}

      <form onSubmit={save} className="space-y-6">
        <div className="p-5 border rounded-lg bg-card grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="md:col-span-3 text-sm font-medium">
            العنوان
            <input
              required
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
            />
          </label>
          <label className="text-sm font-medium">
            البداية المخططة
            <input
              type="date"
              value={plannedStart}
              onChange={(e) => setPlannedStart(e.target.value)}
              className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
            />
          </label>
          <label className="text-sm font-medium">
            النهاية المخططة
            <input
              type="date"
              value={plannedEnd}
              min={plannedStart || undefined}
              onChange={(e) => setPlannedEnd(e.target.value)}
              className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
            />
          </label>
        </div>

        <div className="p-5 border rounded-lg bg-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">الخطوات</h2>
            <button
              type="button"
              onClick={addStep}
              className="px-3 py-1.5 border rounded text-sm hover:bg-muted"
            >
              + إضافة خطوة
            </button>
          </div>
          {steps.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground border border-dashed rounded-md">
              لا توجد خطوات. يمكن إنهاء مهمة بلا خطوات مباشرةً مع ملاحظة.
            </p>
          )}
          {steps.map((step, idx) => (
            <div key={step.position} className="p-4 border rounded-lg bg-background space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm">
                  الخطوة #{step.position}
                  {step.origin === 'OWN' && (
                    <span className="ms-2 px-1.5 py-0.5 rounded text-xs bg-violet-100 text-violet-800">
                      خطوة خاصة
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => removeStep(idx)}
                  className="px-2 py-0.5 text-xs text-destructive hover:bg-destructive/10 rounded"
                >
                  حذف
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  required
                  aria-label="عنوان الخطوة"
                  value={step.titleAr}
                  onChange={(e) => updateStep(idx, { titleAr: e.target.value })}
                  className="md:col-span-2 border rounded p-1.5 text-sm bg-background"
                />
                <select
                  aria-label="نوع الخطوة"
                  value={step.kind}
                  onChange={(e) => updateStep(idx, { kind: e.target.value as CardStepKind })}
                  className="border rounded p-1.5 text-sm bg-background"
                >
                  {STEP_KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
              {step.kind !== 'MANUAL' && (
                <input
                  aria-label="الهدف"
                  placeholder="/grades أو TERM_ANALYSIS?term=T1 أو grades.complete"
                  value={step.target ?? ''}
                  onChange={(e) => updateStep(idx, { target: e.target.value })}
                  className="w-full border rounded p-1.5 text-sm bg-background font-mono"
                  dir="ltr"
                />
              )}
              {steps.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs text-muted-foreground">تعتمد على:</span>
                  {steps
                    .filter((o) => o.position !== step.position)
                    .map((o) => {
                      const on = step.dependsOnPositions.includes(o.position);
                      return (
                        <button
                          key={o.position}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleDep(idx, o.position)}
                          className={`px-2 py-0.5 text-xs rounded border ${
                            on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted'
                          }`}
                        >
                          #{o.position}
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium disabled:opacity-50"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ'}
          </button>
        </div>
      </form>
    </div>
  );
}
