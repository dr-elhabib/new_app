import { z } from 'zod';
import {
  conditionSchema,
  type Condition,
  type MetricKind,
  type MetricLabelOptions,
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

export interface AnalysisRuleMeta {
  allowedTargets: readonly RuleTarget[];
  supportsLevels: boolean;
  studentMetrics: readonly MetricKind[];
  groupMetrics: readonly MetricKind[];
  targetMetrics?: Partial<Record<RuleTarget, readonly MetricKind[]>>;
}

const ORG_CLASS_METRICS: readonly MetricKind[] = [
  'GENERAL_AVERAGE',
  'PROMOTION_RATE',
  'REPEAT_RATE',
  'LEAVE_RATE',
  'UNCLASSIFIED_RATE',
];

const ORG_LEVEL_STREAM_METRICS: readonly MetricKind[] = [
  ...ORG_CLASS_METRICS,
  'GROUP_SHORTFALL',
  'SEATLESS_STUDENTS',
  'AVERAGE_GROUP_SIZE',
  'HEADCOUNT_CHANGE',
];

export const ANALYSIS_RULE_META: Record<string, AnalysisRuleMeta> = {
  [AnalysisCode.PAST_SCHOOLING]: {
    allowedTargets: RULE_TARGETS,
    supportsLevels: false,
    studentMetrics: ['GENERAL_AVERAGE', 'SUBJECT_AVERAGE'],
    groupMetrics: ['GENERAL_AVERAGE', 'SUBJECT_AVERAGE', 'PASS_RATE'],
  },
  [AnalysisCode.TERM_ANALYSIS]: {
    allowedTargets: RULE_TARGETS,
    supportsLevels: true,
    studentMetrics: ['GENERAL_AVERAGE', 'SUBJECT_AVERAGE', 'PROGRESS'],
    groupMetrics: ['GENERAL_AVERAGE', 'SUBJECT_AVERAGE', 'PROGRESS', 'PASS_RATE'],
  },
  [AnalysisCode.STREAM_FIT]: {
    allowedTargets: STREAM_FIT_ALLOWED_TARGETS,
    supportsLevels: true,
    studentMetrics: [
      'GENERAL_AVERAGE',
      'SUBJECT_AVERAGE',
      'WISH_PROFILE',
      'WISH_PROFILE_RANK',
      'GRANTED_WISH',
    ],
    groupMetrics: ['GENERAL_AVERAGE', 'SUBJECT_AVERAGE', 'WISH_SATISFIED_RATE'],
  },
  [AnalysisCode.PROGRESSIVE_ORIENTATION]: {
    allowedTargets: STREAM_FIT_ALLOWED_TARGETS,
    supportsLevels: true,
    studentMetrics: [
      'GENERAL_AVERAGE',
      'SUBJECT_AVERAGE',
      'WISH_PROFILE',
      'GRANTED_WISH',
      'PROPOSAL_CHANGED',
      'WISH_PROFILE_DELTA',
      'WISH_COMPATIBILITY',
      'STATUS_DOWNGRADE',
      'WAITING',
      'UNTAPPED_PROFILE_GAP',
      'PERSISTENT_MISSING',
      'WISH_CHANGES',
    ],
    groupMetrics: [
      'GENERAL_AVERAGE',
      'SUBJECT_AVERAGE',
      'PROPOSAL_CHANGE_RATE',
      'WISH_SATISFIED_RATE',
    ],
  },
  [AnalysisCode.EDUCATIONAL_ORGANIZATION]: {
    allowedTargets: STREAM_FIT_ALLOWED_TARGETS,
    supportsLevels: true,
    studentMetrics: [
      'GENERAL_AVERAGE',
      'SUBJECT_AVERAGE',
      'PROMOTION_GAP',
      'EXPECTED_REPEAT',
      'EXPECTED_LEAVE',
      'REPEAT_COUNT',
      'AGE_MARGIN',
    ],
    groupMetrics: ORG_LEVEL_STREAM_METRICS,
    targetMetrics: {
      CLASS: ORG_CLASS_METRICS,
      LEVEL: ORG_LEVEL_STREAM_METRICS,
      STREAM: ORG_LEVEL_STREAM_METRICS,
    },
  },
};

export function allowedMetricsForRule(analysis: string, target: RuleTarget): readonly MetricKind[] {
  const meta = ANALYSIS_RULE_META[analysis];
  if (!meta) return ['GENERAL_AVERAGE', 'SUBJECT_AVERAGE'];
  if (meta.targetMetrics?.[target]) return meta.targetMetrics[target]!;
  return target === 'STUDENT' ? meta.studentMetrics : meta.groupMetrics;
}

export function maxWishRankForRule(
  schoolType: 'ALL' | 'PRIMARY' | 'MIDDLE' | 'SECONDARY',
  levelCodes?: readonly string[] | null,
): number {
  const codes = levelCodes ?? [];
  if (codes.length > 0) {
    if (codes.every((c) => c === '4AM')) return 4;
    if (codes.every((c) => c === '1AS')) return 6;
  }
  if (schoolType === 'MIDDLE') return 4;
  if (schoolType === 'SECONDARY') return 6;
  return 10;
}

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
 * Allowed targets and metrics are governed per analysis by `ANALYSIS_RULE_META` (D8/D9).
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
    /** Stream codes the rule is limited to (secondary); empty = every stream. */
    streamCodes: z.array(z.string().min(1).max(10)).max(20).default([]),
  })
  .superRefine((r, ctx) => {
    const meta = ANALYSIS_RULE_META[r.analysis];
    if (meta && !meta.allowedTargets.includes(r.target)) {
      ctx.addIssue({ code: 'custom', path: ['target'], message: 'TARGET_NOT_ALLOWED' });
    }
    const allowedMetrics = new Set(allowedMetricsForRule(r.analysis, r.target));
    r.conditions.forEach((c, i) => {
      if (!allowedMetrics.has(c.metric.kind)) {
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
  streamCodes?: string[];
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
  /** Guidance groups already created from proposed groups, keyed by `ruleId`. */
  createdGroups?: Record<string, number>;
}
