import { useCallback, useEffect, useState } from 'react';
import {
  type AudienceDto,
  type CardDiagnosisDto,
  type CardStepKind,
  checkStepDependencies,
  type GeneralObjectiveDto,
  type HumanToolDto,
  type OfficialTextDto,
  type TcCategoryDto,
  type TechnicalCardDetail,
  TimeType,
} from '@oriachad/shared';
import { technicalCardsService } from '@/services/technical-cards.service';

export const TIME_TYPE_CONFIG: Record<string, { label: string; cls: string }> = {
  PERMANENT: { label: 'دائم', cls: 'bg-blue-500/10 text-blue-800 border-blue-500/20' },
  TEMPORARY: { label: 'مؤقت', cls: 'bg-amber-500/10 text-amber-800 border-amber-500/20' },
  ON_ORDER: { label: 'حسب الطلب', cls: 'bg-purple-500/10 text-purple-800 border-purple-500/20' },
};

export const ALGERIAN_MONTHS = [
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
] as const;

export const WEEKS_OF_MONTH = [
  { value: 1, label: 'الأسبوع الأول (01)' },
  { value: 2, label: 'الأسبوع الثاني (02)' },
  { value: 3, label: 'الأسبوع الثالث (03)' },
  { value: 4, label: 'الأسبوع الرابع (04)' },
] as const;

export interface StepRow {
  position: number;
  titleAr: string;
  kind: CardStepKind;
  target: string | null;
  dependsOnPositions: number[];
  origin: 'REFERENCE' | 'OWN';
}

export type RelationKey =
  | 'audienceIds'
  | 'objectiveIds'
  | 'humanToolIds'
  | 'diagnosisIds'
  | 'officialTextIds';

export interface AdviserCardDraft {
  titleAr: string;
  plannedStart: string;
  plannedEnd: string;
  runMonth: number | null;
  runWeek: number | null;
  timeType: TimeType;
  category: string;
  categoryId: number | null;
  materielToots: string;
  feedback: string;
  image: string;
  steps: StepRow[];
  audienceIds: number[];
  objectiveIds: number[];
  humanToolIds: number[];
  diagnosisIds: number[];
  officialTextIds: number[];
}

export interface AdviserCardCatalogs {
  categories: TcCategoryDto[];
  audiences: AudienceDto[];
  objectives: GeneralObjectiveDto[];
  humanTools: HumanToolDto[];
  diagnoses: CardDiagnosisDto[];
  officialTexts: OfficialTextDto[];
}

const INITIAL_DRAFT: AdviserCardDraft = {
  titleAr: '',
  plannedStart: '',
  plannedEnd: '',
  runMonth: null,
  runWeek: null,
  timeType: TimeType.TEMPORARY,
  category: '',
  categoryId: null,
  materielToots: '',
  feedback: '',
  image: '',
  steps: [],
  audienceIds: [],
  objectiveIds: [],
  humanToolIds: [],
  diagnosisIds: [],
  officialTextIds: [],
};

const INITIAL_CATALOGS: AdviserCardCatalogs = {
  categories: [],
  audiences: [],
  objectives: [],
  humanTools: [],
  diagnoses: [],
  officialTexts: [],
};

function toDraft(c: TechnicalCardDetail): AdviserCardDraft {
  return {
    titleAr: c.titleAr,
    plannedStart: c.plannedStart ?? '',
    plannedEnd: c.plannedEnd ?? '',
    runMonth: c.runMonth ?? null,
    runWeek: c.runWeek ?? null,
    timeType: c.timeType || (c.isPermanent ? TimeType.PERMANENT : TimeType.TEMPORARY),
    category: c.category || '',
    categoryId: c.categoryId ?? c.categoryLookup?.id ?? null,
    materielToots: c.materielToots || '',
    feedback: c.feedback || '',
    image: c.image || '',
    steps: c.steps.map((s) => ({
      position: s.position,
      titleAr: s.titleAr,
      kind: s.kind,
      target: s.target,
      dependsOnPositions: s.dependsOnPositions,
      origin: s.origin,
    })),
    audienceIds: c.audiences?.map((a) => a.id) ?? [],
    objectiveIds: c.objectives?.map((o) => o.id) ?? [],
    humanToolIds: c.humanTools?.map((h) => h.id) ?? [],
    diagnosisIds: c.diagnoses?.map((d) => d.id) ?? [],
    officialTextIds: c.officialTexts?.map((ot) => ot.id) ?? [],
  };
}

/** Manages server state, catalogs, and form draft mutations for the adviser technical card page. */
export function useAdviserCardForm(id: string, onArchived: () => void) {
  const [card, setCard] = useState<TechnicalCardDetail | null>(null);
  const [draft, setDraft] = useState<AdviserCardDraft>(INITIAL_DRAFT);
  const [catalogs, setCatalogs] = useState<AdviserCardCatalogs>(INITIAL_CATALOGS);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(() => {
    Promise.all([
      technicalCardsService.getById(id),
      technicalCardsService.getCategories(),
      technicalCardsService.getAudiences(),
      technicalCardsService.getObjectives(),
      technicalCardsService.getHumanTools(),
      technicalCardsService.getDiagnoses(),
      technicalCardsService.getOfficialTexts(),
    ])
      .then(([cardData, categories, audiences, objectives, humanTools, diags, officialTexts]) => {
        setCatalogs({
          categories,
          audiences,
          objectives,
          humanTools,
          diagnoses: diags.map((d) => ({
            id: d.id,
            titleAr: d.titleAr,
            categoryAr: d.categoryAr,
          })),
          officialTexts,
        });
        setCard(cardData);
        setDraft(toDraft(cardData));
      })
      .catch((err: unknown) =>
        setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل تحميل البطاقة.' }),
      );
  }, [id]);

  useEffect(load, [load]);

  const patchDraft = (patch: Partial<AdviserCardDraft>) =>
    setDraft((prev) => ({ ...prev, ...patch }));

  const toggleRelation = (key: RelationKey, relId: number) =>
    setDraft((prev) => {
      const list = prev[key];
      return {
        ...prev,
        [key]: list.includes(relId) ? list.filter((x) => x !== relId) : [...list, relId],
      };
    });

  const addStep = () =>
    setDraft((prev) => ({
      ...prev,
      steps: [
        ...prev.steps,
        {
          position: prev.steps.length + 1,
          titleAr: '',
          kind: 'MANUAL',
          target: null,
          dependsOnPositions: [],
          origin: 'OWN',
        },
      ],
    }));

  const updateStep = (idx: number, patch: Partial<StepRow>) =>
    setDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));

  const removeStep = (idx: number) =>
    setDraft((prev) => {
      const removed = prev.steps[idx]!.position;
      return {
        ...prev,
        steps: prev.steps
          .filter((_, i) => i !== idx)
          .map((s, i) => ({
            ...s,
            position: i + 1,
            dependsOnPositions: s.dependsOnPositions
              .filter((p) => p !== removed)
              .map((p) => (p > removed ? p - 1 : p)),
          })),
      };
    });

  const toggleStepDep = (idx: number, depPos: number) => {
    const cur = draft.steps[idx]!.dependsOnPositions;
    const next = cur.includes(depPos) ? cur.filter((p) => p !== depPos) : [...cur, depPos].sort();
    updateStep(idx, { dependsOnPositions: next });
  };

  const save = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const chk = checkStepDependencies(draft.steps);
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
      const selectedCat = catalogs.categories.find((c) => c.id === draft.categoryId);
      const categoryName = selectedCat
        ? selectedCat.code
        : draft.category || card?.category || undefined;

      const updated = await technicalCardsService.update(id, {
        titleAr: draft.titleAr,
        plannedStart: draft.plannedStart || null,
        plannedEnd: draft.plannedEnd || null,
        steps: draft.steps.map(({ origin: _origin, ...s }) => ({
          ...s,
          target: s.target || null,
        })),
        ...(!isRef
          ? {
              timeType: draft.timeType,
              category: categoryName,
              categoryId: draft.categoryId ? Number(draft.categoryId) : undefined,
              runMonth: draft.runMonth,
              runWeek: draft.runWeek,
              materielToots: draft.materielToots || null,
              feedback: draft.feedback || null,
              image: draft.image || null,
              audienceIds: draft.audienceIds,
              objectiveIds: draft.objectiveIds,
              humanToolIds: draft.humanToolIds,
              diagnosisIds: draft.diagnosisIds,
              officialTextIds: draft.officialTextIds,
            }
          : {}),
      });

      setCard(updated);
      setDraft(toDraft(updated));
      setMsg({ type: 'ok', text: 'تم حفظ البطاقة بنجاح.' });
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل حفظ البطاقة.' });
    } finally {
      setSaving(false);
    }
  };

  const resetToReference = async () => {
    try {
      await technicalCardsService.resetToReference(id);
      setMsg({ type: 'ok', text: 'أُعيدت البطاقة إلى النسخة المرجعية.' });
      load();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'تعذّرت الإعادة.' });
    }
  };

  const archiveCard = async () => {
    try {
      await technicalCardsService.archive(id);
      onArchived();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشلت الأرشفة.' });
    }
  };

  return {
    card,
    draft,
    catalogs,
    saving,
    msg,
    clearMsg: () => setMsg(null),
    patchDraft,
    toggleRelation,
    addStep,
    updateStep,
    removeStep,
    toggleStepDep,
    save,
    resetToReference,
    archiveCard,
  };
}
