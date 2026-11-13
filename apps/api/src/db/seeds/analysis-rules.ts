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
} as const;

const DEFAULT_RULES: Array<{
  diagnosis: keyof typeof DIAGNOSES;
  target: RuleTarget;
  combine: 'AND' | 'OR';
  conditions: Condition[];
  proposeGroup: boolean;
}> = [
  { diagnosis: 'belowCore', target: 'STUDENT', combine: 'OR', conditions: CORE.map((s) => below(s, 10)), proposeGroup: true },
  { diagnosis: 'fragileCore', target: 'STUDENT', combine: 'OR', conditions: CORE.map((s) => band(s, 10, 12)), proposeGroup: true },
  {
    diagnosis: 'classBelow',
    target: 'CLASS',
    combine: 'AND',
    conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
    proposeGroup: false,
  },
  { diagnosis: 'professorBelow', target: 'PROFESSOR', combine: 'OR', conditions: CORE.map((s) => below(s, 10)), proposeGroup: false },
];

/**
 * Default past-schooling rules for middle and secondary schools (2.26). Idempotent:
 * does nothing once any past-schooling rule exists, so admin edits are never overwritten.
 */
export async function seedAnalysisRules(db: Database): Promise<void> {
  const existing = await db
    .select({ id: analysisRules.id })
    .from(analysisRules)
    .where(eq(analysisRules.analysis, 'PAST_SCHOOLING'))
    .limit(1);
  if (existing.length > 0) return;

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
  for (const schoolType of ['MIDDLE', 'SECONDARY'] as const) {
    for (const r of DEFAULT_RULES) {
      await db.insert(analysisRules).values({
        analysis: 'PAST_SCHOOLING',
        schoolType,
        target: r.target,
        combine: r.combine,
        conditions: r.conditions,
        diagnosisId: ids.get(r.diagnosis)!,
        proposeGroup: r.proposeGroup,
        position: position++,
      });
    }
  }
}
