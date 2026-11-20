'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  type AudienceDto,
  type CardStepInput,
  type CardStepKind,
  checkStepDependencies,
  type DiagnosisView,
  type GeneralObjectiveDto,
  type HumanToolDto,
  type OfficialTextDto,
  type ReferenceCardDto,
  SchoolType,
  type SchoolTypeOrAll,
  type TcCategoryDto,
  TimeType,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooNotebook, OdooSheet } from '@/components/odoo/layout';

const STEP_KINDS: Array<{ value: CardStepKind; label: string }> = [
  { value: 'MANUAL', label: 'إجراء يدوي (MANUAL)' },
  { value: 'SCREEN_LINK', label: 'رابط شاشة داخلية (SCREEN_LINK)' },
  { value: 'DOWNLOAD', label: 'تحميل ملف / استمارة (DOWNLOAD)' },
  { value: 'OPEN_ANALYSIS', label: 'فتح التحليل (OPEN_ANALYSIS)' },
  { value: 'CHECK', label: 'تحقق تلقائي (CHECK)' },
  { value: 'LESSON_PLAN', label: 'مخطط حصة إعلامية (LESSON_PLAN)' },
];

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

export default function CardEditorPage() {
  const params = useParams();
  const router = useRouter();
  const idParam = params.id as string;
  const isNew = idParam === 'new';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [code, setCode] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [category, setCategory] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [audience, setAudience] = useState<SchoolTypeOrAll>(SchoolType.SECONDARY);
  const [timeType, setTimeType] = useState<TimeType>(TimeType.TEMPORARY);
  const [runMonth, setRunMonth] = useState<number | null>(null);
  const [runWeek, setRunWeek] = useState<number | null>(null);
  const [steps, setSteps] = useState<CardStepInput[]>([]);
  const [materielToots, setMaterielToots] = useState('');
  const [feedback, setFeedback] = useState('');
  const [image, setImage] = useState('');
  const [version, setVersion] = useState(1);
  const [publishedVersion, setPublishedVersion] = useState<number | null>(null);

  // Lookups data
  const [categories, setCategories] = useState<TcCategoryDto[]>([]);
  const [audiencesList, setAudiencesList] = useState<AudienceDto[]>([]);
  const [objectivesList, setObjectivesList] = useState<GeneralObjectiveDto[]>([]);
  const [humanToolsList, setHumanToolsList] = useState<HumanToolDto[]>([]);
  const [diagnosesList, setDiagnosesList] = useState<DiagnosisView[]>([]);
  const [officialTextsList, setOfficialTextsList] = useState<OfficialTextDto[]>([]);

  // Selected relation IDs
  const [selectedAudienceIds, setSelectedAudienceIds] = useState<number[]>([]);
  const [selectedObjectiveIds, setSelectedObjectiveIds] = useState<number[]>([]);
  const [selectedHumanToolIds, setSelectedHumanToolIds] = useState<number[]>([]);
  const [selectedDiagnosisIds, setSelectedDiagnosisIds] = useState<number[]>([]);
  const [selectedOfficialTextIds, setSelectedOfficialTextIds] = useState<number[]>([]);

  // Load existing card and all lookups
  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiFetch<TcCategoryDto[]>('/admin/tc-categories').catch(() => []),
      apiFetch<AudienceDto[]>('/admin/audiences').catch(() => []),
      apiFetch<GeneralObjectiveDto[]>('/admin/general-objectives').catch(() => []),
      apiFetch<HumanToolDto[]>('/admin/human-tools').catch(() => []),
      apiFetch<DiagnosisView[]>('/admin/diagnoses').catch(() => []),
      apiFetch<OfficialTextDto[]>('/admin/official-texts').catch(() => []),
      !isNew ? apiFetch<ReferenceCardDto>(`/admin/cards/${idParam}`) : Promise.resolve(null),
    ])
      .then(([cats, auds, objs, tools, diags, texts, card]) => {
        setCategories(cats);
        setAudiencesList(auds);
        setObjectivesList(objs);
        setHumanToolsList(tools);
        setDiagnosesList(diags);
        setOfficialTextsList(texts);

        if (card) {
          setCode(card.code);
          setTitleAr(card.titleAr);
          setCategory(card.category || '');
          setCategoryId(card.categoryId ?? card.categoryLookup?.id ?? (cats[0]?.id ?? null));
          setAudience(card.audience);
          setTimeType(card.timeType || (card.isPermanent ? TimeType.PERMANENT : TimeType.TEMPORARY));
          setMaterielToots(card.materielToots || '');
          setFeedback(card.feedback || '');
          setImage(card.image || '');
          setRunMonth(card.runMonth ?? null);
          setRunWeek(card.runWeek ?? null);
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
          setSelectedAudienceIds(card.audiences?.map((a) => a.id) ?? []);
          setSelectedObjectiveIds(card.objectives?.map((o) => o.id) ?? []);
          setSelectedHumanToolIds(card.humanTools?.map((h) => h.id) ?? []);
          setSelectedDiagnosisIds(card.diagnoses?.map((d) => d.id) ?? []);
          setSelectedOfficialTextIds(card.officialTexts?.map((ot) => ot.id) ?? []);
        } else if (cats.length > 0) {
          setCategoryId(cats[0]?.id ?? null);
          setCategory(cats[0]?.nameAr ?? '');
        }
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'فشل تحميل بيانات البطاقة أو المعطيات.');
      })
      .finally(() => setLoading(false));
  }, [idParam, isNew]);

  const toggleRelationId = (
    list: number[],
    setList: React.Dispatch<React.SetStateAction<number[]>>,
    id: number,
  ) => {
    setList((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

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
      const categoryName =
        category ||
        categories.find((c) => c.id === categoryId)?.nameAr ||
        'عام';

      const payload = {
        ...(isNew ? { code } : {}),
        titleAr,
        category: categoryName,
        categoryId: categoryId ? Number(categoryId) : undefined,
        audience,
        timeType,
        isPermanent: timeType === TimeType.PERMANENT,
        materielToots: materielToots || null,
        feedback: feedback || null,
        image: image || null,
        audienceIds: selectedAudienceIds,
        objectiveIds: selectedObjectiveIds,
        humanToolIds: selectedHumanToolIds,
        diagnosisIds: selectedDiagnosisIds,
        officialTextIds: selectedOfficialTextIds,
        runMonth,
        runWeek,
        steps,
      };

      if (isNew) {
        await apiFetch('/admin/cards', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        router.push('/admin/cards');
      } else {
        await apiFetch(`/admin/cards/${idParam}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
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

  const tabs = [
    {
      id: 'steps',
      label: 'الخطوات والمراحل',
      badge: steps.length,
      content: (
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-foreground">خطوات ومراحل تنفيذ البطاقة</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                رتّب الخطوات وحدد نوع الإجراء والخطوات التي تعتمد عليها
              </p>
            </div>
            <button
              type="button"
              onClick={addStep}
              className="px-3 py-1.5 border rounded-md text-sm font-medium hover:bg-muted transition"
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
                                #{other.position} {other.titleAr || 'بدون عنوان'}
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
      ),
    },
    {
      id: 'lookups',
      label: 'المعطيات والأهداف',
      content: (
        <div className="space-y-6 pt-2">
          {/* Audiences */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-foreground">الفئات المستهدفة (Audiences)</h3>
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
            <h3 className="text-sm font-bold text-foreground">الأهداف العامة (General Objectives)</h3>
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
            <h3 className="text-sm font-bold text-foreground">الوسائل البشرية (Human Tools)</h3>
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
            <h3 className="text-sm font-bold text-foreground">التشخيصات المرتبطة (Diagnoses)</h3>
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
            <h3 className="text-sm font-bold text-foreground">النصوص والمناشير الرسمية (Official Texts)</h3>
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
        </div>
      ),
    },
    {
      id: 'materials',
      label: 'الوسائل والملاحظات',
      content: (
        <div className="space-y-4 pt-2">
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
              aria-label="الملاحظات والتوجيهات التقويمية"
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
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <ControlPanel
        title={pageTitle}
        subtitle={
          isNew
            ? 'تعريف بطاقة تقنية مرجعية رسمية جديدة لمستشاري التوجيه.'
            : `تعديل معطيات وخطوات البطاقة المرجعية ${code}.`
        }
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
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
          {/* Basic Header Fields */}
          <div className="p-5 border rounded-lg bg-card space-y-4">
            <h2 className="text-lg font-bold">المعلومات الأساسية</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="card-code" className="text-sm font-medium">
                  الرمز التعريفي (فريد، أحرف لاتينية كبيرة):
                </label>
                <input
                  id="card-code"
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
                <label htmlFor="card-title" className="text-sm font-medium">عنوان البطاقة (بالعربية):</label>
                <input
                  id="card-title"
                  type="text"
                  required
                  placeholder="مثال: بطاقة المتابعة النفسية والتربوية"
                  value={titleAr}
                  onChange={(e) => setTitleAr(e.target.value)}
                  className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
                />
              </div>

              <div>
                <label htmlFor="time-type-select" className="text-sm font-medium">طبيعة التوقيت:</label>
                <select
                  id="time-type-select"
                  aria-label="طبيعة التوقيت"
                  value={timeType}
                  onChange={(e) => setTimeType(e.target.value as TimeType)}
                  className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
                >
                  <option value={TimeType.TEMPORARY}>مؤقت (TEMPORARY)</option>
                  <option value={TimeType.PERMANENT}>دائم (PERMANENT)</option>
                  <option value={TimeType.ON_ORDER}>حسب الطلب (ON_ORDER)</option>
                </select>
              </div>

              <div>
                <label htmlFor="category-select" className="text-sm font-medium">تصنيف البطاقة:</label>
                <select
                  id="category-select"
                  aria-label="تصنيف البطاقة"
                  value={categoryId !== null ? String(categoryId) : ''}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    setCategoryId(val);
                    const c = categories.find((cat) => cat.id === val);
                    if (c) setCategory(c.nameAr);
                  }}
                  className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
                >
                  <option value="">-- اختر التصنيف --</option>
                  {categories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.nameAr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="audience-select" className="text-sm font-medium">الطور المستهدف:</label>
                <select
                  id="audience-select"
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
                <label htmlFor="card-run-month" className="text-sm font-medium">
                  شهر الإنجاز الافتراضي:
                </label>
                <select
                  id="card-run-month"
                  aria-label="شهر الإنجاز الافتراضي"
                  value={runMonth ?? ''}
                  onChange={(e) => setRunMonth(e.target.value ? Number(e.target.value) : null)}
                  className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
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
                <label htmlFor="card-run-week" className="text-sm font-medium">
                  أسبوع الإنجاز الافتراضي:
                </label>
                <select
                  id="card-run-week"
                  aria-label="أسبوع الإنجاز الافتراضي"
                  value={runWeek ?? ''}
                  onChange={(e) => setRunWeek(e.target.value ? Number(e.target.value) : null)}
                  className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
                >
                  <option value="">غير محدد</option>
                  {WEEKS_OF_MONTH.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Odoo Notebook with 3 tabs */}
          <div className="bg-card rounded-lg border p-4">
            <OdooNotebook
              tabs={tabs}
              defaultTab="steps"
            />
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
