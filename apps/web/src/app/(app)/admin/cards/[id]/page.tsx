'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  type CardStepInput,
  type CardStepKind,
  checkStepDependencies,
  type ReferenceCardDto,
  SchoolType,
  type SchoolTypeOrAll,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/layout';

const STEP_KINDS: Array<{ value: CardStepKind; label: string }> = [
  { value: 'MANUAL', label: 'إجراء يدوي (MANUAL)' },
  { value: 'SCREEN_LINK', label: 'رابط شاشة داخلية (SCREEN_LINK)' },
  { value: 'DOWNLOAD', label: 'تحميل ملف / استمارة (DOWNLOAD)' },
  { value: 'OPEN_ANALYSIS', label: 'فتح التحليل (OPEN_ANALYSIS)' },
  { value: 'CHECK', label: 'تحقق تلقائي (CHECK)' },
  { value: 'LESSON_PLAN', label: 'مخطط حصة إعلامية (LESSON_PLAN)' },
];

export default function CardEditorPage() {
  const params = useParams();
  const router = useRouter();
  const idParam = params.id as string;
  const isNew = idParam === 'new';

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [code, setCode] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [category, setCategory] = useState('');
  const [audience, setAudience] = useState<SchoolTypeOrAll>(SchoolType.SECONDARY);
  const [isPermanent, setIsPermanent] = useState(false);
  const [defaultStartOffsetDays, setDefaultStartOffsetDays] = useState(0);
  const [defaultDurationDays, setDefaultDurationDays] = useState(7);
  const [steps, setSteps] = useState<CardStepInput[]>([]);
  const [version, setVersion] = useState(1);
  const [publishedVersion, setPublishedVersion] = useState<number | null>(null);

  // Load existing card
  useEffect(() => {
    if (isNew) return;
    setLoading(true);
    apiFetch<ReferenceCardDto>(`/admin/cards/${idParam}`)
      .then((card) => {
        setCode(card.code);
        setTitleAr(card.titleAr);
        setCategory(card.category);
        setAudience(card.audience);
        setIsPermanent(card.isPermanent);
        setDefaultStartOffsetDays(card.defaultStartOffsetDays);
        setDefaultDurationDays(card.defaultDurationDays);
        setVersion(card.version);
        setPublishedVersion(card.publishedVersion);
        setSteps(
          card.steps.map((s) => ({
            position: s.position,
            titleAr: s.titleAr,
            kind: s.kind,
            target: s.target,
            dependsOnPositions: s.dependsOnPositions ?? [],
          })),
        );
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'فشل تحميل بيانات البطاقة.');
      })
      .finally(() => setLoading(false));
  }, [idParam, isNew]);

  const addStep = () => {
    const nextPos = steps.length + 1;
    setSteps([
      ...steps,
      {
        position: nextPos,
        titleAr: '',
        kind: 'MANUAL',
        target: '',
        dependsOnPositions: [],
      },
    ]);
  };

  const removeStep = (index: number) => {
    const filtered = steps.filter((_, i) => i !== index);
    // Re-index positions 1..N and remove invalid dependencies
    const updated = filtered.map((s, idx) => ({
      ...s,
      position: idx + 1,
      dependsOnPositions: s.dependsOnPositions.filter(
        (p) => p <= filtered.length && p !== s.position,
      ),
    }));
    setSteps(updated);
  };

  const moveStep = (index: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= steps.length) return;

    const list = [...steps];
    const temp = list[index]!;
    list[index] = list[newIdx]!;
    list[newIdx] = temp;

    // Re-assign positions
    const reindexed = list.map((s, i) => ({
      ...s,
      position: i + 1,
    }));
    setSteps(reindexed);
  };

  const updateStepField = <K extends keyof CardStepInput>(
    index: number,
    field: K,
    value: CardStepInput[K],
  ) => {
    const updated = [...steps];
    updated[index] = { ...updated[index]!, [field]: value };
    setSteps(updated);
  };

  const toggleDependency = (stepIndex: number, depPos: number) => {
    const current = steps[stepIndex]!.dependsOnPositions;
    const exists = current.includes(depPos);
    const updated = exists
      ? current.filter((p) => p !== depPos)
      : [...current, depPos].sort((a, b) => a - b);
    updateStepField(stepIndex, 'dependsOnPositions', updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate dependencies locally
    const depRes = checkStepDependencies(steps);
    if (!depRes.ok) {
      if (depRes.code === 'STEP_CYCLE') {
        setError(`خطأ: يوجد تعارض دائري في الخطوة رقم ${depRes.position}`);
      } else {
        setError(`خطأ: الخطوة رقم ${depRes.position} تعتمد على خطوة غير موجودة`);
      }
      return;
    }

    setSaving(true);
    try {
      if (isNew) {
        await apiFetch('/admin/cards', {
          method: 'POST',
          body: JSON.stringify({
            code,
            titleAr,
            category,
            audience,
            isPermanent,
            defaultStartOffsetDays,
            defaultDurationDays,
            steps,
          }),
        });
        router.push('/admin/cards');
      } else {
        await apiFetch(`/admin/cards/${idParam}`, {
          method: 'PUT',
          body: JSON.stringify({
            titleAr,
            category,
            audience,
            isPermanent,
            defaultStartOffsetDays,
            defaultDurationDays,
            steps,
          }),
        });
        router.push('/admin/cards');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل حفظ البطاقة.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-muted-foreground text-sm">
        جاري تحميل تفاصيل البطاقة…
      </div>
    );
  }

  const pageTitle = isNew ? 'إنشاء بطاقة مرجعية جديدة' : `تعديل البطاقة: ${titleAr}`;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">{pageTitle}</h1>

      <ControlPanel
        breadcrumbs={[
          { label: 'الإدارة' },
          { label: 'البطاقات المرجعية', href: '/admin/cards' },
          { label: isNew ? 'بطاقة جديدة' : titleAr },
        ]}
        primaryAction={{
          label: saving ? 'جاري الحفظ…' : isNew ? 'إنشاء البطاقة' : 'حفظ التعديلات',
          onClick: () => {
            const form = document.getElementById('card-form') as HTMLFormElement | null;
            if (form) form.requestSubmit();
          },
          disabled: saving,
        }}
        secondaryActions={
          <Link
            href="/admin/cards"
            className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
          >
            العودة للقائمة
          </Link>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 border-destructive/20 text-destructive flex items-center justify-between"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      <OdooSheet>
        {!isNew && (
          <div className="border-b border-border pb-4 mb-4">
            <h2 className="text-xl font-bold text-foreground">{titleAr}</h2>
            <p className="text-xs text-muted-foreground mt-1">
              الرمز: <span className="font-mono font-semibold">{code}</span> | الإصدار الحالي: v{version}
              {publishedVersion && ` (المنشور: v${publishedVersion})`}
            </p>
          </div>
        )}

        <form id="card-form" onSubmit={handleSubmit} className="space-y-6">
        {/* Card Metadata Card */}
        <div className="p-5 border rounded-lg bg-card space-y-4">
          <h2 className="text-lg font-bold">المعلومات الأساسية</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">
                الرمز التعريفي (فريد، أحرف لاتينية كبيرة):
              </label>
              <input
                type="text"
                required
                disabled={!isNew}
                pattern="^[A-Z0-9_]+$"
                placeholder="مثال: ORIENT_1"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full mt-1 border rounded-md p-2 text-sm bg-background font-mono disabled:opacity-60"
              />
            </div>

            <div>
              <label className="text-sm font-medium">عنوان البطاقة (بالعربية):</label>
              <input
                type="text"
                required
                placeholder="مثال: بطاقة المتابعة النفسية والتربوية"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
              />
            </div>

            <div>
              <label className="text-sm font-medium">الفئة:</label>
              <input
                type="text"
                required
                placeholder="مثال: ORIENTATION أو DIAGNOSIS"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
              />
            </div>

            <div>
              <label className="text-sm font-medium">الطور المستهدف:</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as SchoolTypeOrAll)}
                className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
              >
                <option value="ALL">جميع الأطوار (ALL)</option>
                <option value={SchoolType.PRIMARY}>الابتدائي (PRIMARY)</option>
                <option value={SchoolType.MIDDLE}>المتوسط (MIDDLE)</option>
                <option value={SchoolType.SECONDARY}>الثانوي (SECONDARY)</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-medium">
                بداية الإنجاز الافتراضية (إزاحة بالأيام):
              </label>
              <input
                type="number"
                value={defaultStartOffsetDays}
                onChange={(e) => setDefaultStartOffsetDays(Number(e.target.value))}
                className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
              />
            </div>

            <div>
              <label className="text-sm font-medium">المدة الافتراضية للإنجاز (بالأيام):</label>
              <input
                type="number"
                min={1}
                value={defaultDurationDays}
                onChange={(e) => setDefaultDurationDays(Number(e.target.value))}
                className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
              />
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={isPermanent}
                onChange={(e) => setIsPermanent(e.target.checked)}
              />
              <span className="font-medium">
                بطاقة دائمة (تُعاد متابعتها وتنفيذها مع كل موسم دراسي جديد)
              </span>
            </label>
          </div>
        </div>

        {/* Steps Editor */}
        <div className="p-5 border rounded-lg bg-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">خطوات البطاقة المرجعية</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                رتّب الخطوات وحدد نوع الإجراء والخطوات التي تعتمد عليها
              </p>
            </div>
            <button
              type="button"
              onClick={addStep}
              className="px-3 py-1.5 border rounded text-sm font-medium hover:bg-muted transition"
            >
              + إضافة خطوة
            </button>
          </div>

          {steps.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground border border-dashed rounded-md">
              لا توجد خطوات بعد. اضغط على "إضافة خطوة" لإدراج الخطوة الأولى.
            </div>
          ) : (
            <div className="space-y-3">
              {steps.map((step, idx) => (
                <div
                  key={step.position}
                  className="p-4 border rounded-lg bg-background space-y-3 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2 border-b pb-2">
                    <span className="font-bold text-sm">الخطوة #{step.position}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveStep(idx, 'up')}
                        className="px-2 py-0.5 text-xs border rounded hover:bg-muted disabled:opacity-30"
                      >
                        ▲ لأعلى
                      </button>
                      <button
                        type="button"
                        disabled={idx === steps.length - 1}
                        onClick={() => moveStep(idx, 'down')}
                        className="px-2 py-0.5 text-xs border rounded hover:bg-muted disabled:opacity-30"
                      >
                        ▼ لأسفل
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(idx)}
                        className="px-2 py-0.5 text-xs text-destructive hover:bg-destructive/10 rounded"
                      >
                        حذف
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="text-xs font-medium">عنوان الخطوة:</label>
                      <input
                        type="text"
                        required
                        placeholder="مثال: إجراء المقابلة الفردية مع التلميذ"
                        value={step.titleAr}
                        onChange={(e) => updateStepField(idx, 'titleAr', e.target.value)}
                        className="w-full mt-1 border rounded p-1.5 text-sm bg-background"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium">نوع الإجراء:</label>
                      <select
                        value={step.kind}
                        onChange={(e) =>
                          updateStepField(idx, 'kind', e.target.value as CardStepKind)
                        }
                        className="w-full mt-1 border rounded p-1.5 text-sm bg-background"
                      >
                        {STEP_KINDS.map((k) => (
                          <option key={k.value} value={k.value}>
                            {k.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {step.kind !== 'MANUAL' && (
                    <div>
                      <label className="text-xs font-medium">
                        الهدف / المعرّف المستهدف (مسار الرابط، رمز التحليل، رمز التحقق، أو معرّف
                        الملف):
                      </label>
                      <input
                        type="text"
                        placeholder="مثال: /grades أو TERM_ANALYSIS?term=T1 أو grades.complete أو template-form.pdf"
                        value={step.target ?? ''}
                        onChange={(e) => updateStepField(idx, 'target', e.target.value)}
                        className="w-full mt-1 border rounded p-1.5 text-sm bg-background font-mono"
                      />
                    </div>
                  )}

                  {/* Dependencies multi-select */}
                  {steps.length > 1 && (
                    <div className="pt-1">
                      <label className="text-xs font-medium text-muted-foreground">
                        تعتمد هذه الخطوة على إنجاز الخطوات التالية أولاً:
                      </label>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {steps
                          .filter((other) => other.position !== step.position)
                          .map((other) => {
                            const isChecked = step.dependsOnPositions.includes(other.position);
                            return (
                              <button
                                key={other.position}
                                type="button"
                                onClick={() => toggleDependency(idx, other.position)}
                                className={`px-2.5 py-1 text-xs rounded border transition ${
                                  isChecked
                                    ? 'bg-primary text-primary-foreground border-primary'
                                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                                }`}
                              >
                                {isChecked ? '✓' : '+'} الخطوة #{other.position}{' '}
                                {other.titleAr ? `(${other.titleAr.slice(0, 20)}...)` : ''}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t">
          <Link
            href="/admin/cards"
            className="px-4 py-2 border rounded-md text-sm hover:bg-muted transition"
          >
            إلغاء
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
          >
            {saving ? 'جاري الحفظ…' : isNew ? 'إنشاء البطاقة' : 'حفظ التعديلات'}
          </button>
        </div>
      </form>
      </OdooSheet>
    </div>
  );
}
