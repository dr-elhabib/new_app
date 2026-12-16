import { z } from 'zod';
import type {
  OrganizationDefaults,
  OrganizationDiff,
  OrganizationInput,
  OrganizationResult,
  OrganizationRow,
  OrganizationStation,
} from '../domain/educational-organization/types';
import type { RuleTarget } from '../domain/findings';

export const organizationStationSchema = z.enum(['T1', 'T1T2']);

export const rowKeySchema = z.string().regex(/^[0-9A-Z]+\|[A-Z]*\|[A-Z_]*$/);

export const rowSettingsSchema = z.object({
  open: z.boolean().default(true),
  admissionAverage: z.number().min(0).max(20).nullable(),
  maxAge: z.number().int().min(10).max(30).nullable(),
  maxRepeats: z.number().int().min(0).max(5).nullable(),
  expectedExamPassRate: z.number().min(0).max(100).nullable(),
  maxPerGroup: z.number().int().min(1).max(60).nullable(),
  approvedGroups: z.number().int().min(0).max(100).nullable(),
  expectedIncoming: z.number().int().min(0).max(500).nullable(),
  expectedOutgoing: z.number().int().min(0).max(500).nullable(),
});

export type OrganizationRowSettings = z.infer<typeof rowSettingsSchema>;

export const feederSchema = z
  .object({
    id: z.string().uuid(),
    nameAr: z.string().trim().min(1).max(150),
    registered: z.number().int().min(0).max(2000),
    expectedPass: z.number().int().min(0).max(2000),
    enrolHerePct: z.number().min(0).max(100).nullable(),
    toST: z.number().int().min(0).nullable(),
    toL: z.number().int().min(0).nullable(),
  })
  .superRefine((f, ctx) => {
    if (f.expectedPass > f.registered) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expectedPass'],
        message: 'الناجحون المتوقعون لا يمكن أن يتجاوزوا المسجلين',
      });
    }
    if ((f.toST ?? 0) + (f.toL ?? 0) > f.expectedPass) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['toST'],
        message: 'مجموع المتجهين إلى العلوم والآداب يتجاوز الناجحين المتوقعين',
      });
    }
  });

export type OrganizationFeeder = z.infer<typeof feederSchema>;

export const organizationSettingsBodySchema = z.object({
  general: z.object({
    defaultMaxPerGroup: z.number().int().min(1).max(60).default(40),
    minGroupSize: z.number().int().min(0).max(60).default(20),
    overcrowdingTolerance: z.number().int().min(0).max(10).default(0),
    rooms: z.number().int().min(0).max(300).nullable().default(null),
  }),
  rows: z.record(rowKeySchema, rowSettingsSchema).default({}),
  extraRows: z.array(rowKeySchema).default([]),
  feeders: z.array(feederSchema).max(60).default([]),
  flows: z.record(rowKeySchema, z.record(rowKeySchema, z.number().min(0).max(100))).default({}),
});

export type OrganizationSettingsBody = z.infer<typeof organizationSettingsBodySchema>;
export type OrganizationSettingsRequest = z.input<typeof organizationSettingsBodySchema>;

export const organizationSettingsUpsertSchema = z.object({
  body: organizationSettingsBodySchema,
  version: z.number().int().min(0).optional(),
});

export type OrganizationSettingsUpsertInput = z.infer<typeof organizationSettingsUpsertSchema>;

export interface OrganizationSettingsView {
  body: OrganizationSettingsBody;
  version: number;
  updatedAt: string | null;
}

const reasonArSchema = z.string().trim().min(1).max(500);

const studentStatusOverrideSchema = z.object({
  kind: z.literal('STUDENT_STATUS'),
  station: organizationStationSchema,
  studentId: z.number().int().positive(),
  status: z.enum(['PASS', 'REPEAT', 'LEAVE']),
  reasonAr: reasonArSchema,
});

const cellOverrideSchema = z.object({
  kind: z.literal('CELL'),
  station: organizationStationSchema,
  rowKey: rowKeySchema,
  field: z.enum(['headcount', 'groupsNeeded']),
  value: z.number().int().min(0),
  reasonAr: reasonArSchema,
});

const groupRequestOverrideSchema = z.object({
  kind: z.literal('GROUP_REQUEST'),
  station: organizationStationSchema,
  rowKey: rowKeySchema,
  decision: z.enum(['MODIFIED', 'REJECTED']),
  value: z.number().int().min(0).nullable(),
  reasonAr: reasonArSchema,
});

export const organizationOverrideInputSchema = z
  .discriminatedUnion('kind', [
    studentStatusOverrideSchema,
    cellOverrideSchema,
    groupRequestOverrideSchema,
  ])
  .superRefine((o, ctx) => {
    if (o.kind !== 'GROUP_REQUEST') return;
    if (o.decision === 'MODIFIED' && o.value === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'يجب تحديد عدد الأفواج عند التعديل',
      });
    }
    if (o.decision === 'REJECTED' && o.value !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'لا يُحدد عدد عند الرفض',
      });
    }
  });

export type OrganizationOverride = z.infer<typeof organizationOverrideInputSchema>;

export const organizationQuerySchema = z.object({
  station: organizationStationSchema,
  run: z.enum(['true', 'false', '1', '0']).optional(),
});

export const organizationSaveSchema = z.object({
  station: organizationStationSchema,
});

export const organizationOverrideDeleteQuerySchema = z.object({
  station: organizationStationSchema,
  kind: z.enum(['STUDENT_STATUS', 'CELL', 'GROUP_REQUEST']),
  studentId: z.coerce.number().int().positive().optional(),
  rowKey: rowKeySchema.optional(),
});

export type OrganizationOverrideDeleteQuery = z.infer<typeof organizationOverrideDeleteQuerySchema>;
export type OrganizationQuery = z.infer<typeof organizationQuerySchema>;
export type OrganizationSaveInput = z.infer<typeof organizationSaveSchema>;

export const organizationGroupSchema = z.object({
  station: organizationStationSchema,
  ruleId: z.number().int().positive(),
});

export const organizationInterviewSchema = organizationGroupSchema.extend({
  studentId: z.number().int().positive(),
  clientSubmissionId: z.string().uuid(),
});

export const organizationFollowUpSchema = organizationGroupSchema.extend({
  studentId: z.number().int().positive(),
});

export type OrganizationGroupInput = z.infer<typeof organizationGroupSchema>;
export type OrganizationInterviewInput = z.infer<typeof organizationInterviewSchema>;
export type OrganizationFollowUpInput = z.infer<typeof organizationFollowUpSchema>;

export type OrganizationReadinessCode =
  | 'NO_ENROLLMENTS'
  | 'NO_TERM_GRADES'
  | 'STUDENTS_WITHOUT_AVERAGE'
  | 'RULES_INCOMPLETE'
  | 'FLOWS_NOT_100'
  | 'FLOW_TO_CLOSED_ROW'
  | 'NO_FEEDERS'
  | 'NO_RULES'
  | 'PAST_YEAR_HISTORY_ONLY';

export interface OrganizationReadinessItem {
  code: OrganizationReadinessCode;
  level: 'BLOCKING' | 'WARNING' | 'OK';
  count?: number;
  fixHref?: string;
}

export interface OrganizationSnapshotSummary {
  id: number;
  savedAt: string;
  headcount: number;
  groupsNeeded: number;
  proposedNew: number;
  findingsCount: number;
}

export interface OrganizationResponse {
  station: OrganizationStation;
  readiness: OrganizationReadinessItem[];
  result: OrganizationResult | null;
  saved: { savedAt: string; stale: boolean } | null;
  rules: Array<{
    id: number;
    target: RuleTarget;
    textAr: string;
    diagnosisId: number;
    proposeGroup: boolean;
  }>;
  history: OrganizationSnapshotSummary[];
  diffWithPrevious: OrganizationDiff | null;
  stationComparison: OrganizationDiff | null;
  settings: OrganizationSettingsView;
  rows: OrganizationRow[];
  defaults: OrganizationDefaults;
  input: OrganizationInput | null;
  handledLinks?: Record<string, { interviewId?: number; followUpId?: number }>;
  /** Guidance groups already created from proposed groups, keyed by `ruleId`. */
  createdGroups?: Record<string, number>;
}
