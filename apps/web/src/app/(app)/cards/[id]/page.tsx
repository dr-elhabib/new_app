'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  type CardStepKind,
  checkStepDependencies,
  type TechnicalCardDetail,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/layout';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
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
  const [showArchive, setShowArchive] = useState(false);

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

  const toggleDep = (idx: number, depPos: number) => {
    const cur = steps[idx]!.dependsOnPositions;
    const next = cur.includes(depPos) ? cur.filter((p) => p !== depPos) : [...cur, depPos].sort();
    updateStep(idx, { dependsOnPositions: next });
  };

  const save = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const chk = checkStepDependencies(steps);
    if (!chk.ok) {
      setMsg({
        type: 'err',
        text:
          chk.code === 'STEP_CYCLE'
            ? `تعارض دائري في الخطوة #${chk.position}.`
            : `الخطوة #${chk.position} تعتمد على خطوة غير موجودة.`,
      });
      return;
    }
    setSaving(true);
    setMsg(null);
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

  const handleArchive = async () => {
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
        {msg?.text ?? 'جاري تحميل البطاقة…'}
      </div>
    );
  }

  const badge = originBadge(card);

  return (
    <div className="space-y-4">
      <h1 className="sr-only">{card.titleAr}</h1>

      <ControlPanel
        breadcrumbs={[
          { label: 'البطاقات التقنية', href: '/cards' },
          { label: card.titleAr },
        ]}
        primaryAction={{
          label: saving ? 'جاري الحفظ…' : 'حفظ التعديلات',
          onClick: () => save(),
          disabled: saving,
        }}
        secondaryActions={
          <div className="flex items-center gap-2">
            {card.origin === 'REFERENCE' && (
              <button
                type="button"
                onClick={() => setShowReset(true)}
                className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
              >
                إعادة إلى المرجعية
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowArchive(true)}
              className="inline-flex h-9 items-center justify-center rounded-md border border-destructive/30 bg-destructive/5 px-3 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors"
            >
              أرشفة
            </button>
            <Link
              href="/cards"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              العودة للبطاقات
            </Link>
          </div>
        }
      />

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

      {/* Main Sheet Container */}
      <OdooSheet>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${badge.className}`}>
                {badge.label}
              </span>
              {card.updateAvailable && (
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-800 border border-amber-500/20">
                  تحديث متوفر
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-foreground">{card.titleAr}</h2>
            {card.origin === 'REFERENCE' && card.sourceVersion !== null && (
              <p className="text-xs text-muted-foreground">
                نسختك مبنية على الإصدار v{card.sourceVersion}
              </p>
            )}
          </div>
        </div>

        <form onSubmit={save} className="space-y-6 pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="md:col-span-3 text-xs font-semibold text-foreground">
              العنوان
              <input
                required
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                className="w-full mt-1.5 border border-input rounded-md p-2 text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </label>
            <label className="text-xs font-semibold text-foreground">
              البداية المخططة
              <input
                type="date"
                value={plannedStart}
                onChange={(e) => setPlannedStart(e.target.value)}
                className="w-full mt-1.5 border border-input rounded-md p-2 text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </label>
            <label className="text-xs font-semibold text-foreground">
              النهاية المخططة
              <input
                type="date"
                value={plannedEnd}
                min={plannedStart || undefined}
                onChange={(e) => setPlannedEnd(e.target.value)}
                className="w-full mt-1.5 border border-input rounded-md p-2 text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </label>
          </div>

          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground">الخطوات الإجرائية</h3>
              <button
                type="button"
                onClick={addStep}
                className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
              >
                + إضافة خطوة
              </button>
            </div>
            {steps.length === 0 && (
              <p className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
                لا توجد خطوات. يمكن إنهاء مهمة بلا خطوات مباشرةً مع ملاحظة.
              </p>
            )}
            {steps.map((step, idx) => (
              <div key={step.position} className="p-4 border border-border rounded-xl bg-muted/20 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-xs text-foreground">
                    الخطوة #{step.position}
                    {step.origin === 'OWN' && (
                      <span className="ms-2 px-1.5 py-0.5 rounded text-[11px] bg-violet-500/10 text-violet-700 border border-violet-500/20">
                        خطوة خاصة
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeStep(idx)}
                    className="px-2 py-0.5 text-xs text-destructive hover:bg-destructive/10 rounded transition-colors font-medium"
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
                    placeholder="عنوان الخطوة..."
                    className="md:col-span-2 border border-input rounded-md p-2 text-xs bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                  <select
                    aria-label="نوع الخطوة"
                    value={step.kind}
                    onChange={(e) => updateStep(idx, { kind: e.target.value as CardStepKind })}
                    className="border border-input rounded-md p-2 text-xs bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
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
                    className="w-full border border-input rounded-md p-2 text-xs bg-background font-mono shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    dir="ltr"
                  />
                )}
                {steps.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-muted-foreground">تعتمد على:</span>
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
                            className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                              on ? 'bg-primary text-primary-foreground border-primary font-medium' : 'bg-background border-input text-muted-foreground'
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

          <div className="flex justify-end pt-4 border-t border-border">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-6 text-xs font-medium text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ…' : 'حفظ التعديلات'}
            </button>
          </div>
        </form>
      </OdooSheet>

      {/* Reset to Reference Modal */}
      <OdooConfirmDialog
        open={showReset}
        onOpenChange={setShowReset}
        variant="warning"
        title="إعادة البطاقة إلى النسخة المرجعية؟"
        description="ستُستبدل عناوين خطواتك وتعديلاتك بخطوات أحدث إصدار منشور. لا يمكن التراجع عن هذه العملية."
        confirmLabel="تأكيد الإعادة"
        onConfirm={reset}
      >
        {card.changelog.length > 0 && (
          <div className="space-y-1.5 text-xs text-muted-foreground border-t border-border pt-2 mt-2">
            <span className="font-semibold text-foreground block">سجل التغييرات:</span>
            <ul className="space-y-1">
              {card.changelog.map((c) => (
                <li key={c.version}>
                  <span className="font-mono font-semibold">v{c.version}</span> — {c.noteAr}
                </li>
              ))}
            </ul>
          </div>
        )}
      </OdooConfirmDialog>

      {/* Archive Modal */}
      <OdooConfirmDialog
        open={showArchive}
        onOpenChange={setShowArchive}
        variant="danger"
        title="أرشفة هذه البطاقة"
        description="هل أنت متأكد من رغبتك في أرشفة هذه البطاقة؟"
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchive}
      />
    </div>
  );
}
