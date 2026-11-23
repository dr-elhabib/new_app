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
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  FileText,
  Infinity as InfinityIcon,
  Layers,
  ListTree,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { SearchSelection } from '@/components/ui/form';

function getCardPrefix(cat?: TcCategoryDto | null, aud?: SchoolTypeOrAll): string {
  let catPrefix = 'TCE';
  if (cat) {
    const rawCode = (cat.code || '').trim().toUpperCase();
    if (rawCode.startsWith('TC') && rawCode.length >= 3 && rawCode.length <= 4) {
      catPrefix = rawCode;
    } else {
      const name = cat.nameAr || '';
      if (name.includes('تقييم') || rawCode.includes('EVAL')) catPrefix = 'TCE';
      else if (name.includes('توجيه') || rawCode.includes('ORIENT')) catPrefix = 'TC0';
      else if (name.includes('إعلام') || name.includes('اعلام') || rawCode.includes('INFO')) catPrefix = 'TCI';
      else if (name.includes('إرشاد') || name.includes('ارشاد') || name.includes('متابعة') || rawCode.includes('GUID')) catPrefix = 'TCG';
      else if (name.includes('توثيق') || rawCode.includes('PRINT') || rawCode.includes('REPORT')) catPrefix = 'TCP';
      else if (name.includes('دراسات') || rawCode.includes('ETUDE')) catPrefix = 'TCT';
      else if (name.includes('تسجيل') || rawCode.includes('RECORD')) catPrefix = 'TCR';
      else if (name.includes('نشاطات') || rawCode.includes('DIVERS')) catPrefix = 'TCD';
      else if (rawCode.length >= 1 && rawCode.length <= 3) catPrefix = `TC${rawCode}`;
    }
  }

  let audLetter = 'S';
  if (aud === SchoolType.PRIMARY) audLetter = 'P';
  else if (aud === SchoolType.MIDDLE) audLetter = 'M';
  else if (aud === SchoolType.SECONDARY) audLetter = 'S';
  else if (aud === 'ALL') audLetter = 'A';

  return `${catPrefix}${audLetter}`;
}

function getNextCardCode(
  existingCodes: string[] = [],
  cat?: TcCategoryDto | null,
  aud?: SchoolTypeOrAll,
): string {
  const prefix = getCardPrefix(cat, aud);
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let maxDbNum = 0;
  for (const c of existingCodes) {
    const match = c.match(regex);
    if (match && match[1]) {
      const num = parseInt(match[1], 10);
      if (num > maxDbNum) maxDbNum = num;
    }
  }

  const nextNum = maxDbNum + 1;
  return `${prefix}-${String(nextNum).padStart(3, '0')}`;
}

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

  // Tab State
  const [activeTab, setActiveTab] = useState<'steps' | 'lookups' | 'materials'>('steps');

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
  const [existingCodes, setExistingCodes] = useState<string[]>([]);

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
      apiFetch<ReferenceCardDto[]>('/admin/cards').catch(() => []),
    ])
      .then(([cats, auds, objs, tools, diags, texts, card, allCards]) => {
        setCategories(cats);
        setAudiencesList(auds);
        setObjectivesList(objs);
        setHumanToolsList(tools);
        setDiagnosesList(diags);
        setOfficialTextsList(texts);
        const codes = Array.isArray(allCards) ? allCards.map((c) => c.code).filter(Boolean) : [];
        setExistingCodes(codes);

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
        } else {
          const defaultCat =
            cats.find((c) => c.code === 'TCE' || (c.nameAr && c.nameAr.includes('تقييم'))) ||
            cats[0];
          if (defaultCat) {
            setCategoryId(defaultCat.id);
            setCategory(defaultCat.nameAr);
          }
          const params = new URLSearchParams();
          if (defaultCat?.id) params.set('categoryId', String(defaultCat.id));
          params.set('audience', SchoolType.SECONDARY);
          apiFetch<{ code: string }>(`/admin/cards/next-code?${params.toString()}`)
            .then((res) => {
              if (res?.code) setCode(res.code);
            })
            .catch(() => {
              setCode((prev) =>
                prev ? prev : getNextCardCode(codes, defaultCat, SchoolType.SECONDARY),
              );
            });
        }
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'فشل تحميل بيانات البطاقة أو المعطيات.');
      })
      .finally(() => setLoading(false));
  }, [idParam, isNew]);

  const fetchNextCode = async (catId?: number | null, aud?: SchoolTypeOrAll) => {
    try {
      const params = new URLSearchParams();
      if (catId) params.set('categoryId', String(catId));
      if (aud) params.set('audience', String(aud));
      const res = await apiFetch<{ code: string }>(`/admin/cards/next-code?${params.toString()}`);
      if (res?.code) {
        setCode(res.code);
      }
    } catch {
      const currentCat = categories.find((c) => c.id === catId);
      setCode(getNextCardCode(existingCodes, currentCat, aud));
    }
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

  const fillSampleSteps = () => {
    setSteps([
      {
        position: 1,
        titleAr: 'الاطلاع على النصوص والمناشير الوزارية المرجعية',
        kind: 'MANUAL',
        target: '',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'إعداد واستخراج استمارات ووثائق العمل المطلوبة',
        kind: 'DOWNLOAD',
        target: 'template-card-form.pdf',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'تنفيذ النشاط الميداني ومرافقة التلاميذ المستهدفين',
        kind: 'LESSON_PLAN',
        target: '',
        dependsOnPositions: [2],
      },
      {
        position: 4,
        titleAr: 'تقويم النتائج وتوثيق المتابعة في سجل المستشار',
        kind: 'CHECK',
        target: 'grades.complete',
        dependsOnPositions: [3],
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
        code,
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
      } else {
        await apiFetch(`/admin/cards/${idParam}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      }

      router.push('/admin/cards');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ البطاقة.');
    } finally {
      setSaving(false);
    }
  };

  // Completion calculation
  const isBasicDone = Boolean(titleAr.trim() && categoryId !== null);
  const isStepsDone = steps.length > 0;
  const selectedLookupsCount =
    selectedAudienceIds.length +
    selectedObjectiveIds.length +
    selectedHumanToolIds.length +
    selectedDiagnosisIds.length +
    selectedOfficialTextIds.length;
  const isLookupsDone = selectedLookupsCount > 0;
  const isMaterialsDone = Boolean(materielToots.trim() || feedback.trim() || image.trim());

  let completionPercentage = 0;
  if (isBasicDone) completionPercentage += 40;
  if (isStepsDone) completionPercentage += 20;
  if (isLookupsDone) completionPercentage += 20;
  if (isMaterialsDone) completionPercentage += 20;

  const selectedCategoryObj = categories.find((c) => c.id === categoryId);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header / Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/80 pb-4">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
            <Link href="/admin" className="hover:text-foreground transition-colors">
              الإدارة
            </Link>
            <span>/</span>
            <Link href="/admin/cards" className="hover:text-foreground transition-colors">
              البطاقات المرجعية
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">
              {isNew ? 'بطاقة جديدة' : titleAr || code}
            </span>
          </nav>
          <h1 className="text-2xl font-black tracking-tight text-foreground">
            {isNew ? 'إنشاء بطاقة مرجعية جديدة' : `تعديل البطاقة المرجعية: ${code}`}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            تعريف بطاقة تقنية مرجعية رسمية جديدة لمستشاري التوجيه وضبط مراحل تنفيذها ومعطياتها
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <Link
            href="/admin/cards"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-background px-3.5 text-xs font-semibold hover:bg-muted transition-colors text-foreground"
          >
            <ArrowRight className="size-3.5" />
            <span>العودة للقائمة</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              const form = document.getElementById('card-form') as HTMLFormElement | null;
              if (form) form.requestSubmit();
            }}
            disabled={saving}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-background px-3.5 text-xs font-semibold hover:bg-muted transition-colors text-foreground disabled:opacity-50"
          >
            <Save className="size-3.5 text-muted-foreground" />
            <span>حفظ كمسودة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const form = document.getElementById('card-form') as HTMLFormElement | null;
              if (form) form.requestSubmit();
            }}
            disabled={saving}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground px-4 text-xs font-bold hover:bg-slate-800 transition-colors shadow-xs disabled:opacity-50"
          >
            <Check className="size-4" />
            <span>{saving ? 'جاري الحفظ…' : isNew ? 'إنشاء البطاقة' : 'حفظ التعديلات'}</span>
          </button>
        </div>
      </div>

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

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (Sticky Live Preview & Progress Checklist) */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-4 order-last lg:order-first">
          {/* Card 1: Live Preview */}
          <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border/60 pb-3">
              <div className="flex items-center gap-1.5 font-bold text-foreground">
                <Eye className="size-4 text-primary" />
                <span>معاينة البطاقة المرجعية</span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold text-[11px]">
                إصدار v{version}
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-md bg-purple-500/10 text-purple-700 dark:text-purple-300 font-bold text-xs">
                  {selectedCategoryObj?.nameAr
                    ? `${selectedCategoryObj.nameAr} (${selectedCategoryObj.code || 'TCE'})`
                    : category || 'التقويم (TCE)'}
                </span>
                <span className="font-mono text-xs font-bold px-2 py-1 rounded-md bg-muted border border-border text-foreground">
                  {code || 'TCES-001'}
                </span>
              </div>

              <h3 className="text-base font-bold text-foreground line-clamp-2">
                {titleAr || 'بطاقة تجريبية'}
              </h3>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="px-2.5 py-0.5 rounded-md bg-muted text-foreground font-medium">
                  {audience === SchoolType.SECONDARY
                    ? 'الثانوي'
                    : audience === SchoolType.MIDDLE
                    ? 'المتوسط'
                    : audience === SchoolType.PRIMARY
                    ? 'الابتدائي'
                    : 'جميع الأطوار'}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold inline-flex items-center gap-1">
                  <Clock className="size-3" />
                  {timeType === TimeType.PERMANENT ? 'دائم' : 'مؤقت'}
                </span>
                {timeType !== TimeType.PERMANENT && (runMonth || runWeek) && (
                  <span className="px-2 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
                    {runMonth
                      ? ALGERIAN_MONTHS.find((m) => m.value === runMonth)?.label.split(' ')[0]
                      : ''}
                    {runWeek
                      ? ` • ${WEEKS_OF_MONTH.find((w) => w.value === runWeek)?.label.split(' ')[0]}`
                      : ''}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-center">
                <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60">
                  <span className="block text-lg font-black text-foreground">{steps.length}</span>
                  <span className="text-[11px] text-muted-foreground font-medium">الخطوات</span>
                </div>
                <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60">
                  <span className="block text-lg font-black text-foreground">
                    {selectedLookupsCount}
                  </span>
                  <span className="text-[11px] text-muted-foreground font-medium">المعطيات</span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Completion Progress Checklist */}
          <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-foreground">اكتمال إعداد البطاقة</h4>
              <span className="text-xs font-mono font-bold text-primary">
                {completionPercentage}%
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-[width] duration-300 rounded-full"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`size-4 rounded-full flex items-center justify-center border text-[10px] ${
                      isBasicDone
                        ? 'bg-primary border-primary text-primary-foreground font-bold'
                        : 'border-muted-foreground/40 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span
                    className={isBasicDone ? 'font-medium text-foreground' : 'text-muted-foreground'}
                  >
                    المعلومات الأساسية والعنوان
                  </span>
                </div>
                <span className="text-[10px] text-primary font-bold">مطلوب</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`size-4 rounded-full flex items-center justify-center border text-[10px] ${
                      isStepsDone
                        ? 'bg-primary border-primary text-primary-foreground font-bold'
                        : 'border-muted-foreground/40 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span
                    className={isStepsDone ? 'font-medium text-foreground' : 'text-muted-foreground'}
                  >
                    الخطوات ومراحل التنفيذ
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground font-medium">اختياري</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`size-4 rounded-full flex items-center justify-center border text-[10px] ${
                      isLookupsDone
                        ? 'bg-primary border-primary text-primary-foreground font-bold'
                        : 'border-muted-foreground/40 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span
                    className={
                      isLookupsDone ? 'font-medium text-foreground' : 'text-muted-foreground'
                    }
                  >
                    المعطيات والأهداف المرتبطة
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground font-medium">اختياري</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`size-4 rounded-full flex items-center justify-center border text-[10px] ${
                      isMaterialsDone
                        ? 'bg-primary border-primary text-primary-foreground font-bold'
                        : 'border-muted-foreground/40 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span
                    className={
                      isMaterialsDone ? 'font-medium text-foreground' : 'text-muted-foreground'
                    }
                  >
                    الوسائل المادية والملاحظات
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground font-medium">اختياري</span>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => {
                  const form = document.getElementById('card-form') as HTMLFormElement | null;
                  if (form) form.requestSubmit();
                }}
                disabled={saving}
                className="w-full h-10 rounded-xl bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground hover:bg-slate-800 text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs disabled:opacity-50"
              >
                <Check className="size-4" />
                <span>{saving ? 'جاري الحفظ…' : isNew ? 'إنشاء البطاقة' : 'حفظ التعديلات'}</span>
              </button>
              <Link
                href="/admin/cards"
                className="w-full h-9 rounded-xl border border-input text-foreground hover:bg-muted text-xs font-medium transition flex items-center justify-center"
              >
                إلغاء
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column (Form & Tabs) */}
        <div className="lg:col-span-8 space-y-6">
          <form id="card-form" onSubmit={handleSubmit} className="space-y-6">
            {/* Section 1: Basic Information Card */}
            <div className="p-6 border border-border/80 rounded-2xl bg-card space-y-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <SlidersHorizontal className="size-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-foreground">المعلومات الأساسية</h2>
                    <p className="text-[11px] text-muted-foreground">
                      الرمز التعريفي، التصنيف، التوقيت والطور المستهدف
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-rose-500 dark:text-rose-400">
                  * حقول مطلوبة
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Code Field */}
                <div>
                  <label htmlFor="card-code" className="text-xs font-bold text-foreground block mb-1">
                    الرمز التعريفي <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="card-code"
                      type="text"
                      required
                      disabled
                      placeholder="مثال: TCES-001"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      className="w-full border rounded-xl p-2.5 text-xs bg-muted/60 text-foreground font-mono cursor-not-allowed border-border/80 pe-8"
                    />
                    <button
                      type="button"
                      aria-label="توليد رمز تلقائي"
                      onClick={() => fetchNextCode(categoryId, audience)}
                      className="absolute inset-y-0 end-0 flex items-center pe-2.5 text-muted-foreground hover:text-primary transition-colors"
                      title="توليد رمز تلقائي"
                    >
                      <Sparkles className="size-4" />
                    </button>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    رمز فريد بأحرف لاتينية كبيرة - يتحدث تلقائياً مع التصنيف
                  </p>
                </div>

                {/* Category Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="category-select"
                      className="text-xs font-bold text-foreground"
                    >
                      تصنيف البطاقة <span className="text-destructive">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => fetchNextCode(categoryId, audience)}
                      className="text-xs text-primary hover:underline inline-flex items-center gap-1 font-semibold"
                      title="توليد الرمز تلقائياً من الخادم"
                    >
                      <RotateCcw className="size-3" />
                      <span>توليد تلقائي</span>
                    </button>
                  </div>
                  <select
                    id="category-select"
                    aria-label="تصنيف البطاقة"
                    value={categoryId !== null ? String(categoryId) : ''}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : null;
                      setCategoryId(val);
                      const selectedCat = categories.find((cat) => cat.id === val);
                      if (selectedCat) setCategory(selectedCat.nameAr);
                      if (isNew) {
                        fetchNextCode(val, audience);
                      }
                    }}
                    className="w-full border rounded-xl p-2.5 text-xs bg-background border-border/80"
                  >
                    <option value="">-- اختر التصنيف --</option>
                    {categories.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.nameAr} {c.code ? `(${c.code})` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    يحدد مجال تصنيف البطاقة في دليل المستشار
                  </p>
                </div>

                {/* Title (Full Width) */}
                <div className="md:col-span-2">
                  <label htmlFor="card-title" className="text-xs font-bold text-foreground block mb-1">
                    عنوان البطاقة (بالعربية) <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="card-title"
                    type="text"
                    required
                    placeholder="مثال: فحص المكتسبات والمعارف القبلية"
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    className="w-full border rounded-xl p-2.5 text-xs bg-background border-border/80"
                  />
                </div>

                {/* Time Type Segmented Control */}
                <div>
                  <label htmlFor="time-type-select" className="text-xs font-bold text-foreground block mb-1.5">
                    طبيعة التوقيت
                  </label>
                  {/* Visual Segmented Buttons */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-muted/50 border border-border/60 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setTimeType(TimeType.TEMPORARY)}
                      className={`h-8 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        timeType === TimeType.TEMPORARY
                          ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Clock className="size-3.5" />
                      <span>مؤقت (محدد بزمن)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimeType(TimeType.PERMANENT)}
                      className={`h-8 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        timeType === TimeType.PERMANENT
                          ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <InfinityIcon className="size-3.5" />
                      <span>دائم (طوال السنة)</span>
                    </button>
                  </div>
                  {/* Accessible Select for Form / Tests */}
                  <select
                    id="time-type-select"
                    aria-label="طبيعة التوقيت"
                    value={timeType}
                    onChange={(e) => setTimeType(e.target.value as TimeType)}
                    className="sr-only"
                  >
                    <option value={TimeType.TEMPORARY}>مؤقت (TEMPORARY)</option>
                    <option value={TimeType.PERMANENT}>دائم (PERMANENT)</option>
                    <option value={TimeType.ON_ORDER}>حسب الطلب (ON_ORDER)</option>
                  </select>
                </div>

                {/* Audience Segmented Control */}
                <div>
                  <label htmlFor="audience-select" className="text-xs font-bold text-foreground block mb-1.5">
                    الطور المستهدف
                  </label>
                  {/* Visual Segmented Buttons */}
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-muted/50 border border-border/60 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setAudience(SchoolType.SECONDARY);
                        if (isNew) fetchNextCode(categoryId, SchoolType.SECONDARY);
                      }}
                      className={`h-8 rounded-lg text-xs font-semibold transition-colors ${
                        audience === SchoolType.SECONDARY
                          ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      الثانوي
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAudience(SchoolType.MIDDLE);
                        if (isNew) fetchNextCode(categoryId, SchoolType.MIDDLE);
                      }}
                      className={`h-8 rounded-lg text-xs font-semibold transition-colors ${
                        audience === SchoolType.MIDDLE
                          ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      المتوسط
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAudience('ALL');
                        if (isNew) fetchNextCode(categoryId, 'ALL');
                      }}
                      className={`h-8 rounded-lg text-xs font-semibold transition-colors ${
                        audience === 'ALL'
                          ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      جميع الأطوار
                    </button>
                  </div>
                  {/* Accessible Select for Form / Tests */}
                  <select
                    id="audience-select"
                    value={audience}
                    onChange={(e) => {
                      const newAud = e.target.value as SchoolTypeOrAll;
                      setAudience(newAud);
                      if (isNew) fetchNextCode(categoryId, newAud);
                    }}
                    className="sr-only"
                  >
                    <option value="ALL">جميع الأطوار (ALL)</option>
                    <option value={SchoolType.PRIMARY}>الابتدائي (PRIMARY)</option>
                    <option value={SchoolType.MIDDLE}>المتوسط (MIDDLE)</option>
                    <option value={SchoolType.SECONDARY}>الثانوي (SECONDARY)</option>
                  </select>
                </div>

                {/* Run Month & Week (Conditional) */}
                {timeType !== TimeType.PERMANENT && (
                  <>
                    <div>
                      <label
                        htmlFor="card-run-month"
                        className="text-xs font-bold text-foreground block mb-1"
                      >
                        شهر الإنجاز الافتراضي
                      </label>
                      <select
                        id="card-run-month"
                        aria-label="شهر الإنجاز الافتراضي"
                        value={runMonth ?? ''}
                        onChange={(e) =>
                          setRunMonth(e.target.value ? Number(e.target.value) : null)
                        }
                        className="w-full border rounded-xl p-2.5 text-xs bg-background border-border/80"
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
                      <label
                        htmlFor="card-run-week"
                        className="text-xs font-bold text-foreground block mb-1"
                      >
                        أسبوع الإنجاز الافتراضي
                      </label>
                      <select
                        id="card-run-week"
                        aria-label="أسبوع الإنجاز الافتراضي"
                        value={runWeek ?? ''}
                        onChange={(e) =>
                          setRunWeek(e.target.value ? Number(e.target.value) : null)
                        }
                        className="w-full border rounded-xl p-2.5 text-xs bg-background border-border/80"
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
                )}
              </div>
            </div>

            {/* Section 2: Tabs (Notebook) */}
            <div className="border border-border/80 rounded-2xl bg-card shadow-xs">
              {/* Tab Navigation */}
              <div className="flex items-center border-b border-border/80 bg-muted/20 px-4 rounded-t-2xl">
                <button
                  type="button"
                  onClick={() => setActiveTab('steps')}
                  className={`flex items-center gap-2 py-3 px-4 border-b-2 font-bold text-xs transition-colors ${
                    activeTab === 'steps'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <ListTree className="size-4" />
                  <span>الخطوات والمراحل</span>
                  <span className="rounded-full bg-primary/10 text-primary px-1.5 py-0.2 text-[10px] font-mono">
                    {steps.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('lookups')}
                  className={`flex items-center gap-2 py-3 px-4 border-b-2 font-bold text-xs transition-colors ${
                    activeTab === 'lookups'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Compass className="size-4" />
                  <span>المعطيات والأهداف</span>
                  <span className="rounded-full bg-primary/10 text-primary px-1.5 py-0.2 text-[10px] font-mono">
                    {selectedLookupsCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('materials')}
                  className={`flex items-center gap-2 py-3 px-4 border-b-2 font-bold text-xs transition-colors ${
                    activeTab === 'materials'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Wrench className="size-4" />
                  <span>الوسائل والملاحظات</span>
                </button>
              </div>

              {/* Tab Content */}
              <div className="p-6">
                {/* Tab 1: Steps */}
                {activeTab === 'steps' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-border/60 pb-3">
                      <div>
                        <h3 className="text-sm font-bold text-foreground">
                          خطوات ومراحل تنفيذ البطاقة
                        </h3>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          رتّب الخطوات وحدد نوع الإجراء والاعتماديات بين المراحل
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addStep}
                        className="px-3.5 py-1.5 rounded-lg border border-input bg-background text-xs font-bold hover:bg-muted transition text-foreground"
                      >
                        + إضافة خطوة
                      </button>
                    </div>

                    {steps.length === 0 ? (
                      <div className="p-10 text-center rounded-2xl border border-dashed border-border/80 bg-muted/20 space-y-4">
                        <div className="size-12 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
                          <ListTree className="size-6" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-sm font-bold text-foreground">لا توجد خطوات بعد</h4>
                          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                            اضغط على "إضافة خطوة" لإدراج الخطوة الأولى وتحديد نوع الإجراء والاعتماديات.
                          </p>
                        </div>
                        <div className="flex items-center justify-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={addStep}
                            className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 transition shadow-xs"
                          >
                            + إضافة الخطوة الأولى
                          </button>
                          <button
                            type="button"
                            onClick={fillSampleSteps}
                            className="px-4 py-2 rounded-xl border border-input bg-background hover:bg-muted text-xs font-semibold transition text-foreground"
                          >
                            تعبئة خطوات نموذجية
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {steps.map((step, idx) => (
                          <div
                            key={step.position}
                            className="p-4 border border-border/80 rounded-xl bg-background space-y-3 shadow-xs"
                          >
                            <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                              <span className="font-bold text-xs text-foreground">
                                الخطوة #{step.position}
                              </span>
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
                                <label className="text-[11px] font-bold block mb-1">
                                  عنوان الخطوة:
                                </label>
                                <input
                                  type="text"
                                  required
                                  placeholder="مثال: الاطلاع على المنشور التوجيهي"
                                  value={step.titleAr}
                                  onChange={(e) => updateStepField(idx, 'titleAr', e.target.value)}
                                  className="w-full border rounded-lg p-2 text-xs bg-background"
                                />
                              </div>

                              <div>
                                <label className="text-[11px] font-bold block mb-1">
                                  نوع الإجراء:
                                </label>
                                <select
                                  value={step.kind}
                                  onChange={(e) =>
                                    updateStepField(idx, 'kind', e.target.value as CardStepKind)
                                  }
                                  className="w-full border rounded-lg p-2 text-xs bg-background"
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
                                <label className="text-[11px] font-bold block mb-1">
                                  الهدف / المعرّف المستهدف (مسار الرابط، رمز التحليل، أو معرّف
                                  الملف):
                                </label>
                                <input
                                  type="text"
                                  placeholder="مثال: /grades أو TERM_ANALYSIS?term=T1 أو template-form.pdf"
                                  value={step.target ?? ''}
                                  onChange={(e) => updateStepField(idx, 'target', e.target.value)}
                                  className="w-full border rounded-lg p-2 text-xs bg-background font-mono"
                                />
                              </div>
                            )}

                            {steps.length > 1 && (
                              <div className="pt-1">
                                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                                  تعتمد هذه الخطوة على إنجاز الخطوات التالية أولاً:
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                  {steps
                                    .filter((other) => other.position !== step.position)
                                    .map((other) => {
                                      const isChecked = step.dependsOnPositions.includes(
                                        other.position,
                                      );
                                      return (
                                        <button
                                          key={other.position}
                                          type="button"
                                          onClick={() => toggleDependency(idx, other.position)}
                                          className={`px-2.5 py-1 text-xs rounded-lg border transition ${
                                            isChecked
                                              ? 'bg-primary text-primary-foreground border-primary font-bold'
                                              : 'bg-muted/50 text-muted-foreground hover:bg-muted'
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
                )}

                {/* Tab 2: Lookups (2 Columns matching Image 2) */}
                {activeTab === 'lookups' && (
                  <div className="space-y-6">
                    <div className="border-b border-border/60 pb-3">
                      <h3 className="text-sm font-bold text-foreground">
                        ربط المعطيات والأهداف
                      </h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        اختر الفئات المستهدفة، الأهداف، الوسائل البشرية، التشخيصات والنصوص الرسمية
                        المرتبطة بالبطاقة
                      </p>
                    </div>

                    <div className="space-y-6">
                      {/* 1. Audiences */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-foreground">
                            الفئات المستهدفة
                          </h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
                            {selectedAudienceIds.length} محددة
                          </span>
                        </div>
                        <SearchSelection
                          mode="multiple"
                          variant="dropdown"
                          maxVisibleTags={3}
                          value={selectedAudienceIds}
                          onChange={(vals) => setSelectedAudienceIds((vals || []).map(Number))}
                          options={audiencesList.map((aud) => ({
                            value: aud.id,
                            label: aud.nameAr,
                          }))}
                          placeholder="ابحث واختر الفئات المستهدفة..."
                          searchPlaceholder="بحث في الفئات المستهدفة..."
                          emptyText="لا توجد فئات مستهدفة مسجلة"
                          noResultsText="لا توجد نتائج مطابقة للبحث"
                        />
                      </div>

                      {/* 2. Objectives */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-foreground">
                            الأهداف العامة
                          </h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
                            {selectedObjectiveIds.length} محددة
                          </span>
                        </div>
                        <SearchSelection<GeneralObjectiveDto>
                          mode="multiple"
                          variant="dropdown"
                          maxVisibleTags={3}
                          value={selectedObjectiveIds}
                          onChange={(vals) => setSelectedObjectiveIds((vals || []).map(Number))}
                          options={objectivesList.map((obj) => ({
                            value: obj.id,
                            label: obj.contentAr,
                            raw: obj,
                            description: obj.subObjectives?.length
                              ? `الأهداف الفرعية: ${obj.subObjectives.map((s) => s.contentAr).join('، ')}`
                              : undefined,
                          }))}
                          renderTag={(opt, onRemove) => {
                            const subs = opt.raw?.subObjectives || [];
                            const tooltipText = subs.length
                              ? `الأهداف الفرعية:\n${subs.map((s) => `• ${s.contentAr}`).join('\n')}`
                              : undefined;
                            return (
                              <div
                                key={opt.value}
                                className="relative group/obj inline-flex items-center max-w-full"
                              >
                                <span
                                  title={tooltipText}
                                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200/80 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700 text-xs font-medium shadow-2xs hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors cursor-help max-w-[240px] sm:max-w-[280px]"
                                >
                                  <span className="truncate flex-1 min-w-0 px-1" dir="rtl">
                                    {opt.label}
                                  </span>
                                  {subs.length > 0 && (
                                    <span className="rounded-full bg-primary/10 text-primary dark:bg-primary/20 px-1.5 py-0.2 text-[10px] font-mono shrink-0">
                                      {subs.length}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    aria-label={`إزالة ${opt.label}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onRemove();
                                    }}
                                    className="rounded-full p-0.5 text-muted-foreground hover:bg-black/10 dark:hover:bg-white/10 hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring shrink-0"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </span>
                                {subs.length > 0 && (
                                  <div className="absolute bottom-full mb-2 start-0 hidden group-hover/obj:block w-80 p-3 bg-popover text-popover-foreground border border-border rounded-xl shadow-xl z-50 text-right pointer-events-none animate-in fade-in-50 zoom-in-95">
                                    <div className="text-[11px] font-bold mb-1.5 pb-1 border-b border-border/60 text-primary">
                                      الأهداف الفرعية ({subs.length}):
                                    </div>
                                    <ul className="list-disc list-inside space-y-1 text-xs text-muted-foreground">
                                      {subs.map((sub: any) => (
                                        <li key={sub.id} className="leading-snug text-foreground">
                                          {sub.contentAr}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            );
                          }}
                          placeholder="ابحث واختر الأهداف العامة..."
                          searchPlaceholder="بحث في الأهداف العامة..."
                          emptyText="لا توجد أهداف عامة مسجلة"
                          noResultsText="لا توجد نتائج مطابقة للبحث"
                        />
                      </div>

                      {/* 3. Diagnoses */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-foreground">
                            التشخيصات المرتبطة
                          </h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
                            {selectedDiagnosisIds.length} محددة
                          </span>
                        </div>
                        <SearchSelection
                          mode="multiple"
                          variant="dropdown"
                          maxVisibleTags={3}
                          value={selectedDiagnosisIds}
                          onChange={(vals) => setSelectedDiagnosisIds((vals || []).map(Number))}
                          options={diagnosesList.map((diag) => ({
                            value: diag.id,
                            label: diag.titleAr,
                            badge: diag.categoryAr,
                            description: diag.descriptionAr || undefined,
                          }))}
                          placeholder="ابحث واختر التشخيصات المرتبطة..."
                          searchPlaceholder="بحث في التشخيصات المرتبطة..."
                          emptyText="لا توجد تشخيصات مسجلة"
                          noResultsText="لا توجد نتائج مطابقة للبحث"
                        />
                      </div>

                      {/* 4. Human Tools */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-foreground">
                            الوسائل البشرية
                          </h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
                            {selectedHumanToolIds.length} محددة
                          </span>
                        </div>
                        <SearchSelection
                          mode="multiple"
                          variant="dropdown"
                          maxVisibleTags={3}
                          value={selectedHumanToolIds}
                          onChange={(vals) => setSelectedHumanToolIds((vals || []).map(Number))}
                          options={humanToolsList.map((tool) => ({
                            value: tool.id,
                            label: `${tool.firstName} ${tool.lastName}`,
                            description: tool.address || undefined,
                          }))}
                          placeholder="ابحث واختر الوسائل البشرية..."
                          searchPlaceholder="بحث في الوسائل البشرية..."
                          emptyText="لا توجد وسائل بشرية مسجلة"
                          noResultsText="لا توجد نتائج مطابقة للبحث"
                        />
                      </div>

                      {/* 5. Official Texts */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-foreground">
                            النصوص والمناشير الرسمية
                          </h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
                            {selectedOfficialTextIds.length} محددة
                          </span>
                        </div>
                        <SearchSelection
                          mode="multiple"
                          variant="dropdown"
                          maxVisibleTags={3}
                          value={selectedOfficialTextIds}
                          onChange={(vals) => setSelectedOfficialTextIds((vals || []).map(Number))}
                          options={officialTextsList.map((txt) => ({
                            value: txt.id,
                            label: txt.titleAr,
                            badge: txt.number ? `[${txt.number}]` : undefined,
                          }))}
                          placeholder="ابحث واختر النصوص الرسمية..."
                          searchPlaceholder="بحث في النصوص والمناشير الرسمية..."
                          emptyText="لا توجد نصوص رسمية مسجلة"
                          noResultsText="لا توجد نتائج مطابقة للبحث"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 3: Materials & Notes (Matching Image 3) */}
                {activeTab === 'materials' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label
                          htmlFor="card-materials"
                          className="text-xs font-bold text-foreground block"
                        >
                          الوسائل المادية والتجهيزات
                        </label>
                        <textarea
                          id="card-materials"
                          aria-label="الوسائل المادية والتجهيزات"
                          rows={6}
                          value={materielToots}
                          onChange={(e) => setMaterielToots(e.target.value)}
                          placeholder="قائمة التجهيزات والوسائل المادية المطلوبة لتنفيذ البطاقة (مثال: جهاز عرض، مطبوعات، استبيانات)..."
                          className="w-full border rounded-xl p-3 text-xs bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition resize-none border-border/80"
                        />
                      </div>

                      <div className="space-y-2">
                        <label
                          htmlFor="card-feedback"
                          className="text-xs font-bold text-foreground block"
                        >
                          الملاحظات والتوجيهات التقويمية
                        </label>
                        <textarea
                          id="card-feedback"
                          aria-label="الملاحظات والتوجيهات التقويمية"
                          rows={6}
                          value={feedback}
                          onChange={(e) => setFeedback(e.target.value)}
                          placeholder="ملاحظات وتوجيهات خاصة بالمتابعة وتقويم أثر النشاط..."
                          className="w-full border rounded-xl p-3 text-xs bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition resize-none border-border/80"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 pt-4 border-t border-border/60">
                      <label
                        htmlFor="card-image"
                        className="text-xs font-bold text-foreground block"
                      >
                        رابط الصورة أو المخطط التوضيحي{' '}
                        <span className="text-muted-foreground font-normal">(اختياري)</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="card-image"
                          aria-label="رابط الصورة أو المخطط التوضيحي"
                          type="text"
                          dir="ltr"
                          value={image}
                          onChange={(e) => setImage(e.target.value)}
                          placeholder="https://example.com/card-diagram.png"
                          className="flex-1 border rounded-xl p-2.5 text-xs bg-background font-mono border-border/80"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!image) setImage('https://example.com/card-diagram.png');
                          }}
                          className="px-3.5 py-2.5 rounded-xl border border-input bg-muted/40 hover:bg-muted text-xs font-medium text-foreground transition whitespace-nowrap"
                        >
                          معاينة مخطط تجريبي
                        </button>
                      </div>
                      {image && (
                        <div className="mt-3 p-3 rounded-xl border border-border/80 bg-muted/20">
                          <p className="text-[11px] text-muted-foreground mb-2">معاينة الصورة:</p>
                          <img
                            src={image}
                            alt="مخطط البطاقة"
                            className="max-h-48 rounded-lg object-contain border bg-background mx-auto"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
