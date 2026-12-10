import type { Condition, RuleTarget } from '@oriachad/shared';
import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../client';
import { analysisRules, diagnoses } from '../schema/index';

const below = (subject: string, value: number): Condition => ({
  metric: { kind: 'SUBJECT_AVERAGE', subject },
  max: { value, inclusive: false },
});
const band = (subject: string, min: number, max: number): Condition => ({
  metric: { kind: 'SUBJECT_AVERAGE', subject },
  min: { value: min, inclusive: true },
  max: { value: max, inclusive: false },
});
const CORE = ['AR', 'FR', 'MATH'];

/** Diagnoses the default rules lead to; created in the catalogue when missing. */
const DIAGNOSES = {
  belowCore: { categoryAr: 'التحصيل الدراسي', titleAr: 'تحصيل دون المتوسط في المواد الأساسية' },
  fragileCore: { categoryAr: 'التحصيل الدراسي', titleAr: 'تحصيل هشّ في المواد الأساسية' },
  classBelow: { categoryAr: 'التحصيل الدراسي', titleAr: 'قسم بمعدل عام دون المتوسط' },
  professorBelow: { categoryAr: 'التحصيل الدراسي', titleAr: 'نتائج دون المتوسط في أقسام الأستاذ' },
  termDrop: { categoryAr: 'التحصيل الدراسي', titleAr: 'تراجع ملحوظ في المعدل الفصلي' },
  termLowPassRate: { categoryAr: 'التحصيل الدراسي', titleAr: 'نسبة نجاح منخفضة في القسم' },
  unplacedOrientation: { categoryAr: 'التوجيه المدرسي', titleAr: 'تعذر التوجيه وفق الرغبات المسجلة' },
  weakFirstWishProfile: { categoryAr: 'التوجيه المدرسي', titleAr: 'ضعف التوافق مع ملمح الرغبة الأولى' },
  lowFirstWishSatisfaction: { categoryAr: 'التوجيه المدرسي', titleAr: 'انخفاض نسبة تلبية الرغبة الأولى' },
  progressiveProposalChanged: { categoryAr: 'التوجيه المدرسي', titleAr: 'تغيّر مقترح التوجيه بين المحطتين' },
  progressiveWish1Dropping: { categoryAr: 'التوجيه المدرسي', titleAr: 'تراجع ملمح الرغبة الأولى بين المحطتين' },
  progressiveWish1Unsatisfied: { categoryAr: 'التوجيه المدرسي', titleAr: 'عدم توافق الرغبة الأولى' },
  progressiveStatusDowngrade: { categoryAr: 'التوجيه المدرسي', titleAr: 'الانتقال إلى إعادة أو مغادرة متوقعة' },
  progressiveWaiting: { categoryAr: 'التوجيه المدرسي', titleAr: 'تلميذ في قائمة الانتظار عند التوزيع' },
  progressiveUntappedGap: { categoryAr: 'التوجيه المدرسي', titleAr: 'قدرة غير مستغلة في شعبة أخرى' },
  progressivePersistentMissing: { categoryAr: 'التوجيه المدرسي', titleAr: 'نقص مستمر في الرغبات أو البيانات بين المحطتين' },
  progressiveWishChanges: { categoryAr: 'التوجيه المدرسي', titleAr: 'تغيير الرغبات المسجلة بين المحطتين' },
  orgPromotionThreshold: { categoryAr: 'التحصيل الدراسي', titleAr: 'على عتبة الانتقال' },
  orgLeaveRisk: { categoryAr: 'التنظيم التربوي', titleAr: 'خطر التسرب' },
  orgSecondRepeat: { categoryAr: 'التنظيم التربوي', titleAr: 'إعادة متكررة متوقعة' },
  orgLastRepeat: { categoryAr: 'التنظيم التربوي', titleAr: 'آخر فرصة للإعادة' },
  orgClassRepeatRate: { categoryAr: 'التنظيم التربوي', titleAr: 'نسبة إعادة مرتفعة في القسم' },
  orgGroupShortfall: { categoryAr: 'التنظيم التربوي', titleAr: 'عجز في الأفواج' },
  orgOvercrowding: { categoryAr: 'التنظيم التربوي', titleAr: 'اكتظاظ متوقع' },
  orgMissingGrades: { categoryAr: 'التنظيم التربوي', titleAr: 'نقص في النقاط' },
} as const;

interface SeedRuleDef {
  analysis:
    | 'PAST_SCHOOLING'
    | 'TERM_ANALYSIS'
    | 'STREAM_FIT'
    | 'PROGRESSIVE_ORIENTATION'
    | 'EDUCATIONAL_ORGANIZATION';
  diagnosis: keyof typeof DIAGNOSES;
  target: RuleTarget;
  combine: 'AND' | 'OR';
  conditions: Condition[];
  proposeGroup: boolean;
}

export const DEFAULT_RULES: SeedRuleDef[] = [
  { analysis: 'PAST_SCHOOLING', diagnosis: 'belowCore', target: 'STUDENT', combine: 'OR', conditions: CORE.map((s) => below(s, 10)), proposeGroup: true },
  { analysis: 'PAST_SCHOOLING', diagnosis: 'fragileCore', target: 'STUDENT', combine: 'OR', conditions: CORE.map((s) => band(s, 10, 12)), proposeGroup: true },
  {
    analysis: 'PAST_SCHOOLING',
    diagnosis: 'classBelow',
    target: 'CLASS',
    combine: 'AND',
    conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
    proposeGroup: false,
  },
  { analysis: 'PAST_SCHOOLING', diagnosis: 'professorBelow', target: 'PROFESSOR', combine: 'OR', conditions: CORE.map((s) => below(s, 10)), proposeGroup: false },
  {
    analysis: 'TERM_ANALYSIS',
    diagnosis: 'termDrop',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'PROGRESS' }, max: { value: -2, inclusive: true } }],
    proposeGroup: true,
  },
  {
    analysis: 'TERM_ANALYSIS',
    diagnosis: 'termLowPassRate',
    target: 'CLASS',
    combine: 'AND',
    conditions: [{ metric: { kind: 'PASS_RATE' }, max: { value: 50, inclusive: false } }],
    proposeGroup: false,
  },
  {
    analysis: 'STREAM_FIT',
    diagnosis: 'unplacedOrientation',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'GRANTED_WISH' }, min: { value: 0, inclusive: true }, max: { value: 0, inclusive: true } }],
    proposeGroup: true,
  },
  {
    analysis: 'STREAM_FIT',
    diagnosis: 'weakFirstWishProfile',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'WISH_PROFILE', wish: 1 }, max: { value: 10, inclusive: false } }],
    proposeGroup: true,
  },
  {
    analysis: 'STREAM_FIT',
    diagnosis: 'lowFirstWishSatisfaction',
    target: 'CLASS',
    combine: 'AND',
    conditions: [{ metric: { kind: 'WISH_SATISFIED_RATE', wish: 1 }, max: { value: 50, inclusive: false } }],
    proposeGroup: false,
  },
  {
    analysis: 'PROGRESSIVE_ORIENTATION',
    diagnosis: 'progressiveProposalChanged',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'PROPOSAL_CHANGED' }, min: { value: 1, inclusive: true } }],
    proposeGroup: false,
  },
  {
    analysis: 'PROGRESSIVE_ORIENTATION',
    diagnosis: 'progressiveWish1Dropping',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'WISH_PROFILE_DELTA', wish: 1 }, max: { value: -1, inclusive: true } }],
    proposeGroup: true,
  },
  {
    analysis: 'PROGRESSIVE_ORIENTATION',
    diagnosis: 'progressiveWish1Unsatisfied',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'WISH_COMPATIBILITY', wish: 1 }, max: { value: 1, inclusive: true } }],
    proposeGroup: true,
  },
  {
    analysis: 'PROGRESSIVE_ORIENTATION',
    diagnosis: 'progressiveStatusDowngrade',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'STATUS_DOWNGRADE' }, min: { value: 1, inclusive: true } }],
    proposeGroup: false,
  },
  {
    analysis: 'PROGRESSIVE_ORIENTATION',
    diagnosis: 'progressiveWaiting',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'WAITING' }, min: { value: 1, inclusive: true } }],
    proposeGroup: false,
  },
  {
    analysis: 'PROGRESSIVE_ORIENTATION',
    diagnosis: 'progressiveUntappedGap',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'UNTAPPED_PROFILE_GAP' }, min: { value: 2, inclusive: true } }],
    proposeGroup: false,
  },
  {
    analysis: 'PROGRESSIVE_ORIENTATION',
    diagnosis: 'progressivePersistentMissing',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'PERSISTENT_MISSING' }, min: { value: 1, inclusive: true } }],
    proposeGroup: false,
  },
  {
    analysis: 'PROGRESSIVE_ORIENTATION',
    diagnosis: 'progressiveWishChanges',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [{ metric: { kind: 'WISH_CHANGES' }, min: { value: 1, inclusive: true } }],
    proposeGroup: false,
  },
  // EDUCATIONAL_ORGANIZATION (spec §6.7)
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgPromotionThreshold',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [
      {
        metric: { kind: 'PROMOTION_GAP' },
        min: { value: -1, inclusive: true },
        max: { value: 0, inclusive: false },
      },
    ],
    proposeGroup: true,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgLeaveRisk',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [
      {
        metric: { kind: 'EXPECTED_LEAVE' },
        min: { value: 1, inclusive: true },
        max: { value: 1, inclusive: true },
      },
    ],
    proposeGroup: true,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgSecondRepeat',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [
      {
        metric: { kind: 'EXPECTED_REPEAT' },
        min: { value: 1, inclusive: true },
        max: { value: 1, inclusive: true },
      },
      { metric: { kind: 'REPEAT_COUNT' }, min: { value: 1, inclusive: true } },
    ],
    proposeGroup: false,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgLastRepeat',
    target: 'STUDENT',
    combine: 'AND',
    conditions: [
      {
        metric: { kind: 'EXPECTED_REPEAT' },
        min: { value: 1, inclusive: true },
        max: { value: 1, inclusive: true },
      },
      {
        metric: { kind: 'AGE_MARGIN' },
        min: { value: 0, inclusive: true },
        max: { value: 0, inclusive: true },
      },
    ],
    proposeGroup: true,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgClassRepeatRate',
    target: 'CLASS',
    combine: 'AND',
    conditions: [{ metric: { kind: 'REPEAT_RATE' }, min: { value: 30, inclusive: true } }],
    proposeGroup: false,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgGroupShortfall',
    target: 'LEVEL',
    combine: 'AND',
    conditions: [{ metric: { kind: 'GROUP_SHORTFALL' }, min: { value: 1, inclusive: true } }],
    proposeGroup: false,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgGroupShortfall',
    target: 'STREAM',
    combine: 'AND',
    conditions: [{ metric: { kind: 'GROUP_SHORTFALL' }, min: { value: 1, inclusive: true } }],
    proposeGroup: false,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgOvercrowding',
    target: 'LEVEL',
    combine: 'AND',
    conditions: [{ metric: { kind: 'AVERAGE_GROUP_SIZE' }, min: { value: 40, inclusive: false } }],
    proposeGroup: false,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgOvercrowding',
    target: 'STREAM',
    combine: 'AND',
    conditions: [{ metric: { kind: 'AVERAGE_GROUP_SIZE' }, min: { value: 40, inclusive: false } }],
    proposeGroup: false,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgMissingGrades',
    target: 'LEVEL',
    combine: 'AND',
    conditions: [{ metric: { kind: 'UNCLASSIFIED_RATE' }, min: { value: 10, inclusive: true } }],
    proposeGroup: false,
  },
  {
    analysis: 'EDUCATIONAL_ORGANIZATION',
    diagnosis: 'orgMissingGrades',
    target: 'STREAM',
    combine: 'AND',
    conditions: [{ metric: { kind: 'UNCLASSIFIED_RATE' }, min: { value: 10, inclusive: true } }],
    proposeGroup: false,
  },
];

/**
 * Default analysis rules for middle and secondary schools (2.26+). Idempotent per analysis:
 * does nothing for an analysis once any rule of that analysis exists, so admin edits are never overwritten.
 */
export async function seedAnalysisRules(db: Database): Promise<void> {
  const analysesToSeed: Array<SeedRuleDef['analysis']> = [];
  for (const analysis of [
    'PAST_SCHOOLING',
    'TERM_ANALYSIS',
    'STREAM_FIT',
    'PROGRESSIVE_ORIENTATION',
    'EDUCATIONAL_ORGANIZATION',
  ] as const) {
    const existing = await db
      .select({ id: analysisRules.id })
      .from(analysisRules)
      .where(eq(analysisRules.analysis, analysis))
      .limit(1);
    if (existing.length === 0) analysesToSeed.push(analysis);
  }
  if (analysesToSeed.length === 0) return;

  const ids = new Map<string, number>();
  for (const [key, d] of Object.entries(DIAGNOSES)) {
    const [found] = await db
      .select({ id: diagnoses.id })
      .from(diagnoses)
      .where(and(eq(diagnoses.titleAr, d.titleAr), isNull(diagnoses.archivedAt)));
    const id = found?.id ?? (await db.insert(diagnoses).values(d).returning())[0]!.id;
    ids.set(key, id);
  }

  let position = 0;
  for (const analysis of analysesToSeed) {
    const rules = DEFAULT_RULES.filter((r) => r.analysis === analysis);
    for (const schoolType of ['MIDDLE', 'SECONDARY'] as const) {
      const levelCodes =
        analysis === 'PROGRESSIVE_ORIENTATION'
          ? [schoolType === 'MIDDLE' ? '4AM' : '1AS']
          : [];
      for (const r of rules) {
        await db.insert(analysisRules).values({
          analysis: r.analysis,
          schoolType,
          target: r.target,
          combine: r.combine,
          conditions: r.conditions,
          diagnosisId: ids.get(r.diagnosis)!,
          proposeGroup: r.proposeGroup,
          levelCodes,
          position: position++,
        });
      }
    }
  }
}
