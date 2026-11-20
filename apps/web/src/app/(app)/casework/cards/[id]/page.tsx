'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  type AudienceDto,
  type CardDiagnosisDto,
  type CardStepKind,
  checkStepDependencies,
  type DiagnosisView,
  type GeneralObjectiveDto,
  type HumanToolDto,
  type OfficialTextDto,
  type TechnicalCardDetail,
  type TcCategoryDto,
  TimeType,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooNotebook, OdooSheet } from '@/components/odoo/layout';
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

const TIME_TYPE_CONFIG: Record<string, { label: string; cls: string }> = {
  PERMANENT: { label: 'دائم', cls: 'bg-blue-500/10 text-blue-800 border-blue-500/20' },
  TEMPORARY: { label: 'مؤقت', cls: 'bg-amber-500/10 text-amber-800 border-amber-500/20' },
  ON_ORDER: { label: 'حسب الطلب', cls: 'bg-purple-500/10 text-purple-800 border-purple-500/20' },
};

const ALGERIAN_MONTHS = [
  { value: 9, label: 'سبتمبر (09)' },
  { value: 10, label: 'أكتوبر (10)' },
  { value: 11, label: 'نوفمبر (11)' },
  { value: 12, label: 'ديسمبر (12)' },
  { value: 1, label: 'جانفي (01)' },
  { value: 2, label: 'فيفري (02)' },
  { value: 3, label: 'مارس (03)' },
  { value: 4, label: 'أفريل (04)' },
  { value: 5, label: 'ماي (05)' },
  { value: 6, label: 'جوان (06)' },
  { value: 7, label: 'جويلية (07)' },
  { value: 8, label: 'أوت (08)' },
];

const WEEKS_OF_MONTH = [
  { value: 1, label: 'الأسبوع الأول (01)' },
  { value: 2, label: 'الأسبوع الثاني (02)' },
  { value: 3, label: 'الأسبوع الثالث (03)' },
  { value: 4, label: 'الأسبوع الرابع (04)' },
];

interface StepRow {
  position: number;
  titleAr: string;
  kind: CardStepKind;
  target: string | null;
  dependsOnPositions: number[];
  origin: 'REFERENCE' | 'OWN';
}

export default function AdviserCardPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [card, setCard] = useState<TechnicalCardDetail | null>(null);

  // Editable fields
  const [titleAr, setTitleAr] = useState('');
  const [plannedStart, setPlannedStart] = useState('');
  const [plannedEnd, setPlannedEnd] = useState('');
  const [runMonth, setRunMonth] = useState<number | null>(null);
  const [runWeek, setRunWeek] = useState<number | null>(null);
  const [timeType, setTimeType] = useState<TimeType>(TimeType.TEMPORARY);
  const [category, setCategory] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [materielToots, setMaterielToots] = useState('');
  const [feedback, setFeedback] = useState('');
  const [image, setImage] = useState('');
  const [steps, setSteps] = useState<StepRow[]>([]);

  // Lookup selections for OWN and CLONE cards
  const [selectedAudienceIds, setSelectedAudienceIds] = useState<number[]>([]);
  const [selectedObjectiveIds, setSelectedObjectiveIds] = useState<number[]>([]);
  const [selectedHumanToolIds, setSelectedHumanToolIds] = useState<number[]>([]);
  const [selectedDiagnosisIds, setSelectedDiagnosisIds] = useState<number[]>([]);
  const [selectedOfficialTextIds, setSelectedOfficialTextIds] = useState<number[]>([]);

  // Catalogs
  const [categories, setCategories] = useState<TcCategoryDto[]>([]);
  const [audiencesList, setAudiencesList] = useState<AudienceDto[]>([]);
  const [objectivesList, setObjectivesList] = useState<GeneralObjectiveDto[]>([]);
  const [humanToolsList, setHumanToolsList] = useState<HumanToolDto[]>([]);
  const [diagnosesList, setDiagnosesList] = useState<CardDiagnosisDto[]>([]);
  const [officialTextsList, setOfficialTextsList] = useState<OfficialTextDto[]>([]);

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showReset, setShowReset] = useState(false);
  const [showArchive, setShowArchive] = useState(false);

  const apply = (c: TechnicalCardDetail) => {
    setCard(c);
    setTitleAr(c.titleAr);
    setPlannedStart(c.plannedStart ?? '');
    setPlannedEnd(c.plannedEnd ?? '');
    setRunMonth(c.runMonth ?? null);
    setRunWeek(c.runWeek ?? null);
    setTimeType(c.timeType || (c.isPermanent ? TimeType.PERMANENT : TimeType.TEMPORARY));
    setCategory(c.category || '');
    setCategoryId(c.categoryId ?? c.categoryLookup?.id ?? null);
    setMaterielToots(c.materielToots || '');
    setFeedback(c.feedback || '');
    setImage(c.image || '');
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
    setSelectedAudienceIds(c.audiences?.map((a) => a.id) ?? []);
    setSelectedObjectiveIds(c.objectives?.map((o) => o.id) ?? []);
    setSelectedHumanToolIds(c.humanTools?.map((h) => h.id) ?? []);
    setSelectedDiagnosisIds(c.diagnoses?.map((d) => d.id) ?? []);
    setSelectedOfficialTextIds(c.officialTexts?.map((ot) => ot.id) ?? []);
  };

  const load = useCallback(() => {
    Promise.all([
      apiFetch<TechnicalCardDetail>(`/cards/${id}`),
      apiFetch<TcCategoryDto[]>('/admin/tc-categories').catch(() => []),
      apiFetch<AudienceDto[]>('/admin/audiences').catch(() => []),
      apiFetch<GeneralObjectiveDto[]>('/admin/general-objectives').catch(() => []),
      apiFetch<HumanToolDto[]>('/admin/human-tools').catch(() => []),
      apiFetch<DiagnosisView[]>('/diagnoses').catch(() =>
        apiFetch<DiagnosisView[]>('/admin/diagnoses').catch(() => []),
      ),
      apiFetch<OfficialTextDto[]>('/admin/official-texts').catch(() => []),
    ])
      .then(([cardData, cats, auds, objs, tools, diags, texts]) => {
        setCategories(cats);
        setAudiencesList(auds);
        setObjectivesList(objs);
        setHumanToolsList(tools);
        setDiagnosesList(
          diags.map((d) => ({
            id: d.id,
            titleAr: d.titleAr,
            categoryAr: d.categoryAr,
          })),
        );
        setOfficialTextsList(texts);
        apply(cardData);
      })
      .catch((err: unknown) =>
        setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل تحميل البطاقة.' }),
      );
  }, [id]);

  useEffect(load, [load]);

  const toggleRelationId = (
    list: number[],
    setList: React.Dispatch<React.SetStateAction<number[]>>,
    relId: number,
  ) => {
    setList((prev) =>
      prev.includes(relId) ? prev.filter((item) => item !== relId) : [...prev, relId],
    );
  };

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
      const isRef = card?.origin === 'REFERENCE';
      const categoryName =
        category ||
        categories.find((c) => c.id === categoryId)?.nameAr ||
        'عام';

      const payload = {
        titleAr,
        plannedStart: plannedStart || null,
        plannedEnd: plannedEnd || null,
        steps: steps.map(({ origin: _origin, ...s }) => ({ ...s, target: s.target || null })),
        ...(!isRef
          ? {
              timeType,
              category: categoryName,
              categoryId: categoryId ? Number(categoryId) : undefined,
              runMonth,
              runWeek,
              materielToots: materielToots || null,
              feedback: feedback || null,
              image: image || null,
              audienceIds: selectedAudienceIds,
              objectiveIds: selectedObjectiveIds,
              humanToolIds: selectedHumanToolIds,
              diagnosisIds: selectedDiagnosisIds,
              officialTextIds: selectedOfficialTextIds,
            }
          : {}),
      };

      const updated = await apiFetch<TechnicalCardDetail>(`/cards/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      apply(updated);
      setMsg({ type: 'ok', text: 'تم حفظ البطاقة بنجاح.' });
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
      router.push('/casework/cards');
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
  const isOwner = card.origin === 'OWN' || card.origin === 'CLONE';
  const timeConf = TIME_TYPE_CONFIG[timeType] ?? {
    label: timeType,
    cls: 'bg-muted text-muted-foreground border-border',
  };

  const tabs = [
    {
      id: 'steps',
      label: 'خطوات التنفيذ والمواعيد',
      badge: steps.length,
      content: (
        <div className="space-y-6 pt-2">
          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border rounded-lg bg-muted/10">
            <div>
              <label htmlFor="card-start" className="text-xs font-semibold text-foreground">
                البداية المخططة
              </label>
              <input
                id="card-start"
                type="date"
                value={plannedStart}
                onChange={(e) => setPlannedStart(e.target.value)}
                className="w-full mt-1.5 border border-input rounded-md p-2 text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
            <div>
              <label htmlFor="card-end" className="text-xs font-semibold text-foreground">
                النهاية المخططة
              </label>
              <input
                id="card-end"
                type="date"
                value={plannedEnd}
                min={plannedStart || undefined}
                onChange={(e) => setPlannedEnd(e.target.value)}
                className="w-full mt-1.5 border border-input rounded-md p-2 text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>

          {/* Steps */}
          <div className="space-y-4">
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
            {steps.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
                لا توجد خطوات. يمكن إنهاء مهمة بلا خطوات مباشرةً مع ملاحظة.
              </p>
            ) : (
              steps.map((step, idx) => (
                <div
                  key={step.position}
                  className="p-4 border border-border rounded-xl bg-muted/20 space-y-3"
                >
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
                      aria-label="عنوان الخطوة"
                      value={step.titleAr}
                      onChange={(e) => updateStep(idx, { titleAr: e.target.value })}
                      placeholder="عنوان الخطوة..."
                      className="md:col-span-2 border border-input rounded-md p-2 text-xs bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                      required
                    />
                    <select
                      aria-label="نوع الخطوة"
                      value={step.kind}
                      onChange={(e) =>
                        updateStep(idx, { kind: e.target.value as CardStepKind })
                      }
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
                      aria-label="مسار الرابط أو الملف"
                      value={step.target ?? ''}
                      onChange={(e) => updateStep(idx, { target: e.target.value })}
                      placeholder="المسار أو الملف أو رمز التحليل..."
                      className="w-full border border-input rounded-md p-2 text-xs bg-background font-mono shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  )}

                  {steps.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-muted-foreground">تعتمد على:</span>
                      {steps
                        .filter((o) => o.position !== step.position)
                        .map((o) => {
                          const active = step.dependsOnPositions.includes(o.position);
                          return (
                            <button
                              key={o.position}
                              type="button"
                              onClick={() => toggleDep(idx, o.position)}
                              className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${
                                active
                                  ? 'bg-primary text-primary-foreground border-primary'
                                  : 'border-input bg-background hover:bg-muted text-muted-foreground'
                              }`}
                            >
                              #{o.position} {o.titleAr ? `(${o.titleAr.slice(0, 15)})` : ''}
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ),
    },
    {
      id: 'lookups',
      label: 'المعطيات والأهداف',
      content: (
        <div className="space-y-6 pt-2">
          {isOwner ? (
            /* Editable checklists for OWN / CLONE cards */
            <>
              {/* Audiences */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-foreground">الفئات المستهدفة</h3>
                {audiencesList.length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا توجد فئات مستهدفة مسجلة.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {audiencesList.map((aud) => {
                      const checked = selectedAudienceIds.includes(aud.id);
                      return (
                        <label
                          key={aud.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                            checked ? 'bg-primary/5 border-primary font-medium' : 'bg-background hover:bg-muted/50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            aria-label={aud.nameAr}
                            checked={checked}
                            onChange={() =>
                              toggleRelationId(selectedAudienceIds, setSelectedAudienceIds, aud.id)
                            }
                            className="rounded border-input text-primary focus:ring-primary"
                          />
                          <span>{aud.nameAr}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Objectives */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-foreground">الأهداف العامة</h3>
                {objectivesList.length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا توجد أهداف عامة مسجلة.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {objectivesList.map((obj) => {
                      const checked = selectedObjectiveIds.includes(obj.id);
                      const subs = obj.subObjectives || [];
                      return (
                        <div
                          key={obj.id}
                          className={`p-2.5 rounded-lg border transition ${
                            checked ? 'bg-primary/5 border-primary' : 'bg-background hover:bg-muted/50'
                          }`}
                        >
                          <label className="flex items-center gap-2 cursor-pointer text-xs">
                            <input
                              type="checkbox"
                              aria-label={obj.contentAr}
                              checked={checked}
                              onChange={() =>
                                toggleRelationId(selectedObjectiveIds, setSelectedObjectiveIds, obj.id)
                              }
                              className="rounded border-input text-primary focus:ring-primary"
                            />
                            <span className={checked ? 'font-medium text-foreground' : 'text-foreground'}>
                              {obj.contentAr}
                            </span>
                          </label>
                          {checked && subs.length > 0 && (
                            <div className="mt-2 ps-6 pt-1 border-t border-primary/20">
                              <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                الأهداف الفرعية:
                              </span>
                              <ul className="list-disc list-inside space-y-0.5 text-xs text-muted-foreground">
                                {subs.map((sub) => (
                                  <li key={sub.id}>{sub.contentAr}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Human Tools */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-foreground">الوسائل البشرية</h3>
                {humanToolsList.length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا توجد وسائل بشرية مسجلة.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {humanToolsList.map((tool) => {
                      const checked = selectedHumanToolIds.includes(tool.id);
                      const name = `${tool.firstName} ${tool.lastName}${tool.address ? ` (${tool.address})` : ''}`;
                      return (
                        <label
                          key={tool.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                            checked ? 'bg-primary/5 border-primary font-medium' : 'bg-background hover:bg-muted/50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            aria-label={name}
                            checked={checked}
                            onChange={() =>
                              toggleRelationId(selectedHumanToolIds, setSelectedHumanToolIds, tool.id)
                            }
                            className="rounded border-input text-primary focus:ring-primary"
                          />
                          <span>{name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Diagnoses */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-foreground">التشخيصات المرتبطة</h3>
                {diagnosesList.length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا توجد تشخيصات مسجلة.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {diagnosesList.map((diag) => {
                      const checked = selectedDiagnosisIds.includes(diag.id);
                      return (
                        <label
                          key={diag.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                            checked ? 'bg-primary/5 border-primary font-medium' : 'bg-background hover:bg-muted/50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            aria-label={diag.titleAr}
                            checked={checked}
                            onChange={() =>
                              toggleRelationId(selectedDiagnosisIds, setSelectedDiagnosisIds, diag.id)
                            }
                            className="rounded border-input text-primary focus:ring-primary"
                          />
                          <span>{diag.titleAr}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Official Texts */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-foreground">النصوص والمناشير الرسمية</h3>
                {officialTextsList.length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا توجد نصوص رسمية مسجلة.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {officialTextsList.map((txt) => {
                      const checked = selectedOfficialTextIds.includes(txt.id);
                      const title = `${txt.number ? `[${txt.number}] ` : ''}${txt.titleAr}`;
                      return (
                        <label
                          key={txt.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                            checked ? 'bg-primary/5 border-primary font-medium' : 'bg-background hover:bg-muted/50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            aria-label={title}
                            checked={checked}
                            onChange={() =>
                              toggleRelationId(selectedOfficialTextIds, setSelectedOfficialTextIds, txt.id)
                            }
                            className="rounded border-input text-primary focus:ring-primary"
                          />
                          <span>{title}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Clean read-only view for REFERENCE cards */
            <>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-muted-foreground">الفئات المستهدفة</h3>
                {(card.audiences?.length ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">—</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {card.audiences!.map((a) => (
                      <span
                        key={a.id}
                        className="px-2.5 py-1 rounded-md text-xs font-medium bg-muted border border-border text-foreground"
                      >
                        {a.nameAr}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-muted-foreground">الأهداف العامة</h3>
                {(card.objectives?.length ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">—</p>
                ) : (
                  <div className="space-y-2 text-xs text-foreground">
                    {card.objectives!.map((o) => {
                      const subs = o.subObjectives || [];
                      return (
                        <div key={o.id} className="p-2 rounded border bg-muted/20">
                          <div className="font-medium flex items-center gap-2">
                            <span className="text-primary">•</span>
                            {o.contentAr}
                          </div>
                          {subs.length > 0 && (
                            <ul className="mt-1.5 ps-5 list-disc space-y-0.5 text-xs text-muted-foreground">
                              {subs.map((sub) => (
                                <li key={sub.id}>{sub.contentAr}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-muted-foreground">الوسائل البشرية</h3>
                {(card.humanTools?.length ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">—</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {card.humanTools!.map((h) => (
                      <span
                        key={h.id}
                        className="px-2.5 py-1 rounded-md text-xs font-medium bg-muted border border-border text-foreground"
                      >
                        {h.firstName} {h.lastName}
                        {h.address ? ` (${h.address})` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-muted-foreground">التشخيصات المرتبطة</h3>
                {(card.diagnoses?.length ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">—</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {card.diagnoses!.map((d) => (
                      <span
                        key={d.id}
                        className="px-2.5 py-1 rounded-md text-xs font-medium bg-muted border border-border text-foreground"
                      >
                        {d.titleAr}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-muted-foreground">النصوص والمناشير الرسمية</h3>
                {(card.officialTexts?.length ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">—</p>
                ) : (
                  <ul className="space-y-1 text-xs text-foreground">
                    {card.officialTexts!.map((txt) => (
                      <li key={txt.id} className="p-2 rounded border bg-background">
                        {txt.number && <strong className="font-mono me-1">[{txt.number}]</strong>}
                        {txt.titleAr}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      ),
    },
    {
      id: 'materials',
      label: 'الوسائل والملاحظات',
      content: (
        <div className="space-y-4 pt-2">
          {isOwner ? (
            <>
              <div>
                <label htmlFor="card-materials" className="text-sm font-medium">
                  الوسائل المادية والتجهيزات:
                </label>
                <textarea
                  id="card-materials"
                  aria-label="الوسائل المادية والتجهيزات"
                  rows={4}
                  value={materielToots}
                  onChange={(e) => setMaterielToots(e.target.value)}
                  placeholder="قائمة التجهيزات والوسائل المادية المطلوبة لتنفيذ البطاقة..."
                  className="w-full mt-1 border rounded-md p-2.5 text-sm bg-background"
                />
              </div>

              <div>
                <label htmlFor="card-feedback" className="text-sm font-medium">
                  الملاحظات والتوجيهات التقويمية:
                </label>
                <textarea
                  id="card-feedback"
                  aria-label="المالملاحظات والتوجيهات التقويمية"
                  rows={4}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="ملاحظات وتوجيهات خاصة بالمتابعة والتقويم..."
                  className="w-full mt-1 border rounded-md p-2.5 text-sm bg-background"
                />
              </div>

              <div>
                <label htmlFor="card-image" className="text-sm font-medium">
                  رابط الصورة أو المخطط التوضيحي:
                </label>
                <input
                  id="card-image"
                  aria-label="رابط الصورة أو المخطط التوضيحي"
                  type="text"
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="https://example.com/card-diagram.png"
                  className="w-full mt-1 border rounded-md p-2 text-sm bg-background font-mono"
                />
              </div>
            </>
          ) : (
            <div className="space-y-4 text-xs text-foreground">
              <div>
                <h3 className="font-semibold text-muted-foreground mb-1">الوسائل المادية والتجهيزات</h3>
                <p className="p-3 rounded-lg border bg-muted/10 leading-relaxed whitespace-pre-wrap">
                  {card.materielToots || 'لا توجد وسائل مادية محددة.'}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-muted-foreground mb-1">الملاحظات والتوجيهات التقويمية</h3>
                <p className="p-3 rounded-lg border bg-muted/10 leading-relaxed whitespace-pre-wrap">
                  {card.feedback || 'لا توجد ملاحظات تقويمية مسجلة.'}
                </p>
              </div>
              {card.image && (
                <div>
                  <h3 className="font-semibold text-muted-foreground mb-1">المخطط التوضيحي</h3>
                  <a
                    href={card.image}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline font-mono"
                  >
                    معاينة الرابط ↗
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="sr-only">{card.titleAr}</h1>

      <ControlPanel
        breadcrumbs={[
          { label: 'المتابعة والإرشاد', href: '/casework/cards' },
          { label: 'البطاقات التقنية', href: '/casework/cards' },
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
              href="/casework/cards"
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
              <span className={`px-2 py-0.5 rounded text-xs font-medium border ${timeConf.cls}`}>
                {timeConf.label}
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
            <label className="md:col-span-2 text-xs font-semibold text-foreground">
              العنوان
              <input
                required
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                className="w-full mt-1.5 border border-input rounded-md p-2 text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </label>

            {isOwner ? (
              <div>
                <label htmlFor="time-type-select" className="text-xs font-semibold text-foreground">
                  طبيعة التوقيت
                </label>
                <select
                  id="time-type-select"
                  aria-label="طبيعة التوقيت"
                  value={timeType}
                  onChange={(e) => setTimeType(e.target.value as TimeType)}
                  className="w-full mt-1.5 border border-input rounded-md p-2 text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value={TimeType.TEMPORARY}>مؤقت (TEMPORARY)</option>
                  <option value={TimeType.PERMANENT}>دائم (PERMANENT)</option>
                  <option value={TimeType.ON_ORDER}>حسب الطلب (ON_ORDER)</option>
                </select>
              </div>
            ) : (
              <div>
                <span className="text-xs font-semibold text-muted-foreground block">
                  طبيعة التوقيت
                </span>
                <span className="mt-1.5 inline-flex items-center px-3 py-1.5 rounded-md border text-xs font-medium bg-muted/30">
                  {timeConf.label}
                </span>
              </div>
            )}

            {isOwner ? (
              <>
                <div>
                  <label htmlFor="card-run-month" className="text-xs font-semibold text-foreground">
                    شهر الإنجاز
                  </label>
                  <select
                    id="card-run-month"
                    aria-label="شهر الإنجاز"
                    value={runMonth ?? ''}
                    onChange={(e) => setRunMonth(e.target.value ? Number(e.target.value) : null)}
                    className="w-full mt-1.5 border border-input rounded-md p-2 text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="">غير محدد</option>
                    {ALGERIAN_MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="card-run-week" className="text-xs font-semibold text-foreground">
                    أسبوع الإنجاز
                  </label>
                  <select
                    id="card-run-week"
                    aria-label="أسبوع الإنجاز"
                    value={runWeek ?? ''}
                    onChange={(e) => setRunWeek(e.target.value ? Number(e.target.value) : null)}
                    className="w-full mt-1.5 border border-input rounded-md p-2 text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="">غير محدد</option>
                    {WEEKS_OF_MONTH.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <>
                <div>
                  <span className="text-xs font-semibold text-muted-foreground block">
                    شهر الإنجاز
                  </span>
                  <span className="mt-1.5 inline-flex items-center px-3 py-1.5 rounded-md border text-xs font-medium bg-muted/30">
                    {runMonth ? ALGERIAN_MONTHS.find((m) => m.value === runMonth)?.label ?? `الشهر ${runMonth}` : 'غير محدد'}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-semibold text-muted-foreground block">
                    أسبوع الإنجاز
                  </span>
                  <span className="mt-1.5 inline-flex items-center px-3 py-1.5 rounded-md border text-xs font-medium bg-muted/30">
                    {runWeek ? WEEKS_OF_MONTH.find((w) => w.value === runWeek)?.label ?? `الأسبوع ${runWeek}` : 'غير محدد'}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Odoo Notebook with 3 tabs */}
          <div className="bg-card rounded-lg border p-4">
            <OdooNotebook tabs={tabs} defaultTab="steps" />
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

      {/* Reset to Reference Confirm Dialog */}
      <OdooConfirmDialog
        open={showReset}
        onOpenChange={setShowReset}
        variant="warning"
        title="إعادة التعيين إلى النسخة المرجعية"
        description="سيتم حذف جميع تعديلاتك الخاصة وتحديث البطاقة إلى أحدث نسخة رسمية معتمدة من الإدارة."
        confirmLabel="تأكيد الإعادة"
        onConfirm={reset}
      />

      {/* Archive Confirm Dialog */}
      <OdooConfirmDialog
        open={showArchive}
        onOpenChange={setShowArchive}
        variant="danger"
        title="أرشفة البطاقة"
        description="هل أنت متأكد من رغبتك في أرشفة هذه البطاقة؟ لن تظهر في قائمة بطاقاتك النشطة بعد ذلك."
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchive}
      />
    </div>
  );
}
