import { z } from 'zod';
import {
  conditionSchema,
  type Condition,
  type MetricLabelOptions,
  STREAM_FIT_ONLY_METRICS,
  TERM_ONLY_METRICS,
} from '../domain/conditions';
import { AnalysisCode } from '../domain/enums';
import type { RuleTarget } from '../domain/findings';

export interface RuleSubjectScope {
  schoolType: 'PRIMARY' | 'MIDDLE' | 'SECONDARY';
  levelCode: string;
  streamCode: string | null;
}

export interface RuleSubjectOption {
  code: string;
  nameAr: string;
  scopes?: RuleSubjectScope[];
}

const RULE_TARGETS = ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'SUBJECT', 'PROFESSOR'] as const;

export const STREAM_FIT_ALLOWED_TARGETS = ['STUDENT', 'CLASS', 'LEVEL', 'STREAM'] as const;

export const RULE_TARGET_AR: Record<RuleTarget, string> = {
  STUDENT: 'التلميذ',
  CLASS: 'القسم',
  LEVEL: 'المستوى',
  STREAM: 'الشعبة',
  SUBJECT: 'المادة',
  PROFESSOR: 'الأستاذ',
};

/**
 * A rule always leads to a diagnosis of the catalogue (diagnosisId is required).
 * Progress and pass rate exist only in the term analysis, and a pass rate only for groups (D8).
 */
export const analysisRuleInputSchema = z
  .object({
    analysis: z.enum(Object.values(AnalysisCode) as [string, ...string[]]),
    schoolType: z.enum(['ALL', 'PRIMARY', 'MIDDLE', 'SECONDARY']),
    target: z.enum(RULE_TARGETS),
    combine: z.enum(['AND', 'OR']),
    conditions: z.array(conditionSchema).min(1).max(10),
    diagnosisId: z.number().int().positive(),
    proposeGroup: z.boolean().default(false),
    /** Level codes the rule is limited to (D9); empty = every level of its school type. */
    levelCodes: z.array(z.string().min(2).max(4)).max(10).default([]),
  })
  .superRefine((r, ctx) => {
    if (
      r.analysis === AnalysisCode.STREAM_FIT &&
      !(STREAM_FIT_ALLOWED_TARGETS as readonly string[]).includes(r.target)
    ) {
      ctx.addIssue({ code: 'custom', path: ['target'], message: 'TARGET_NOT_ALLOWED' });
    }
    r.conditions.forEach((c, i) => {
      if (TERM_ONLY_METRICS.has(c.metric.kind) && r.analysis !== AnalysisCode.TERM_ANALYSIS) {
        ctx.addIssue({ code: 'custom', path: ['conditions', i, 'metric'], message: 'METRIC_NOT_ALLOWED' });
      }
      if (STREAM_FIT_ONLY_METRICS.has(c.metric.kind) && r.analysis !== AnalysisCode.STREAM_FIT) {
        ctx.addIssue({ code: 'custom', path: ['conditions', i, 'metric'], message: 'METRIC_NOT_ALLOWED' });
      }
      if (
        c.metric.kind === 'PASS_RATE' &&
        (r.target === 'STUDENT' ||
          (r.analysis !== AnalysisCode.TERM_ANALYSIS &&
            r.analysis !== AnalysisCode.PAST_SCHOOLING))
      ) {
        ctx.addIssue({ code: 'custom', path: ['conditions', i, 'metric'], message: 'METRIC_NOT_ALLOWED' });
      }
      if (c.metric.kind === 'WISH_SATISFIED_RATE' && r.target === 'STUDENT') {
        ctx.addIssue({ code: 'custom', path: ['conditions', i, 'metric'], message: 'METRIC_NOT_ALLOWED' });
      }
    });
  });
export type AnalysisRuleInput = z.infer<typeof analysisRuleInputSchema>;

/** How a rule's text names the general average: «معدل الفصل» in the term analysis, «المعدل العام» elsewhere. */
export function ruleLabelOptions(analysis: string): MetricLabelOptions {
  return analysis === AnalysisCode.TERM_ANALYSIS ? { generalAr: 'معدل الفصل' } : {};
}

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
  levelCodes: string[];
  /** e.g. "10 < الرياضيات ≤ 14 أو 10 < اللغة العربية ≤ 14" */
  textAr: string;
}

// --- Past schooling (2.26) ---

export const pastSchoolingGroupSchema = z.object({ ruleId: z.number().int().positive() });
export const pastSchoolingInterviewSchema = z.object({
  ruleId: z.number().int().positive(),
  studentId: z.number().int().positive(),
});
/** Body of `POST /analyses/past-schooling/groups`: turn a rule's findings into a group. */
export type PastSchoolingGroupInput = z.infer<typeof pastSchoolingGroupSchema>;
/** Body of `POST /analyses/past-schooling/interviews`: plan an interview for one finding. */
export type PastSchoolingInterviewInput = z.infer<typeof pastSchoolingInterviewSchema>;

export interface PastSchoolingResponse {
  readiness: import('../domain/past-schooling/readiness').ReadinessItem[];
  /** null while a blocking readiness item is open, and on past years (history only). */
  result: import('../domain/past-schooling/calculate').PastSchoolingResult | null;
  /** ISO timestamp of the stored run this result came from; null when the result is freshly computed and unsaved or absent. */
  computedAt?: string | null;
  /** Rules in force, as text, for the "why" panel. */
  rules?: Array<{ id: number; target: RuleTarget; textAr: string; diagnosisId: number; proposeGroup: boolean }>;
}
