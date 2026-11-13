import { z } from 'zod';
import { conditionSchema, type Condition } from '../domain/conditions';
import { AnalysisCode } from '../domain/enums';
import type { RuleTarget } from '../domain/past-schooling/calculate';

const RULE_TARGETS = ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'SUBJECT', 'PROFESSOR'] as const;

export const RULE_TARGET_AR: Record<RuleTarget, string> = {
  STUDENT: 'التلميذ',
  CLASS: 'القسم',
  LEVEL: 'المستوى',
  STREAM: 'الشعبة',
  SUBJECT: 'المادة',
  PROFESSOR: 'الأستاذ',
};

/** A rule always leads to a diagnosis of the catalogue (diagnosisId is required). */
export const analysisRuleInputSchema = z.object({
  analysis: z.enum(Object.values(AnalysisCode) as [string, ...string[]]),
  schoolType: z.enum(['ALL', 'PRIMARY', 'MIDDLE', 'SECONDARY']),
  target: z.enum(RULE_TARGETS),
  combine: z.enum(['AND', 'OR']),
  conditions: z.array(conditionSchema).min(1).max(10),
  diagnosisId: z.number().int().positive(),
  proposeGroup: z.boolean().default(false),
});
export type AnalysisRuleInput = z.infer<typeof analysisRuleInputSchema>;

export interface AnalysisRuleView {
  id: number;
  analysis: string;
  schoolType: 'ALL' | 'PRIMARY' | 'MIDDLE' | 'SECONDARY';
  target: RuleTarget;
  combine: 'AND' | 'OR';
  conditions: Condition[];
  diagnosisId: number;
  diagnosisTitleAr: string;
  diagnosisCategoryAr: string;
  proposeGroup: boolean;
  /** e.g. "10 < الرياضيات ≤ 14 أو 10 < اللغة العربية ≤ 14" */
  textAr: string;
}
