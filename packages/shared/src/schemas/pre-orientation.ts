import { z } from 'zod';
import type { RuleTarget } from '../domain/findings';

export const orientationOptionTypeSchema = z.enum([
  'STREAM',
  'VOCATIONAL_EDUCATION',
  'VOCATIONAL_TRAINING',
]);
export type OrientationOptionType = z.infer<typeof orientationOptionTypeSchema>;

export const orientationStationSchema = z.enum(['T1', 'T1T2']);
export type OrientationStation = z.infer<typeof orientationStationSchema>;

export const orientationDraftStatusSchema = z.enum(['DRAFT', 'FINAL']);
export type OrientationDraftStatus = z.infer<typeof orientationDraftStatusSchema>;

export const orientationOverridePhaseSchema = z.enum(['PROPOSAL', 'PLACEMENT', 'STATUS']);
export type OrientationOverridePhase = z.infer<typeof orientationOverridePhaseSchema>;

export const preOrientationStudentStatusSchema = z.enum([
  'NO_WISHES',
  'INCOMPLETE',
  'EXPECTED_REPEAT',
  'EXPECTED_LEAVE',
  'NO_STREAM_WISH',
  'CANDIDATE',
]);
export type PreOrientationStudentStatus = z.infer<typeof preOrientationStudentStatusSchema>;

export interface OrientationOptionView {
  id: number;
  levelCode: string;
  sourceStreamCode: string | null;
  type: OrientationOptionType;
  targetStreamId: number | null;
  targetSpecialtyId: number | null;
  nameAr: string;
  orderIndex: number;
}

/** Levels whose students are oriented: 4AM → 1AS and 1AS → 2AS. */
export const ORIENTATION_LEVELS = ['4AM', '1AS'] as const;

/**
 * `POST/PUT /admin/orientation/options`. 4AM has no source stream, 1AS needs one. A STREAM option
 * targets a stream (and a specialty when that stream has specialties); vocational options target nothing.
 */
export const orientationOptionUpsertSchema = z
  .object({
    levelCode: z.enum(ORIENTATION_LEVELS),
    sourceStreamCode: z.string().trim().min(1).max(10).nullable(),
    type: orientationOptionTypeSchema,
    targetStreamId: z.number().int().positive().nullable(),
    targetSpecialtyId: z.number().int().positive().nullable(),
    nameAr: z.string().trim().min(1).max(150),
    orderIndex: z.number().int().min(0).max(1000).default(0),
  })
  .superRefine((v, ctx) => {
    if (v.levelCode === '4AM' && v.sourceStreamCode !== null) {
      ctx.addIssue({ code: 'custom', path: ['sourceStreamCode'], message: 'NO_SOURCE_STREAM_FOR_4AM' });
    }
    if (v.levelCode === '1AS' && v.sourceStreamCode === null) {
      ctx.addIssue({ code: 'custom', path: ['sourceStreamCode'], message: 'SOURCE_STREAM_REQUIRED' });
    }
    if (v.type === 'STREAM' && v.targetStreamId === null) {
      ctx.addIssue({ code: 'custom', path: ['targetStreamId'], message: 'TARGET_STREAM_REQUIRED' });
    }
    if (v.type !== 'STREAM' && (v.targetStreamId !== null || v.targetSpecialtyId !== null)) {
      ctx.addIssue({ code: 'custom', path: ['targetStreamId'], message: 'NO_TARGET_FOR_VOCATIONAL' });
    }
  });
export type OrientationOptionUpsertInput = z.infer<typeof orientationOptionUpsertSchema>;
export type OrientationOptionUpsertRequest = z.input<typeof orientationOptionUpsertSchema>;

export const streamProfileSubjectInputSchema = z.object({
  subjectCode: z.string().min(1).max(10),
  coefficient: z.number().int().min(1).max(20),
  threshold: z.number().min(0).max(20).nullable().optional(),
});
export type StreamProfileSubjectInput = z.infer<typeof streamProfileSubjectInputSchema>;

export const streamProfileUpsertSchema = z
  .object({
    defaultThreshold: z.number().min(0).max(20),
    subjects: z.array(streamProfileSubjectInputSchema).min(1).max(20),
  })
  .superRefine((v, ctx) => {
    const seen = new Set<string>();
    for (let i = 0; i < v.subjects.length; i++) {
      const code = v.subjects[i]!.subjectCode;
      if (seen.has(code)) {
        ctx.addIssue({ code: 'custom', path: ['subjects', i, 'subjectCode'], message: 'DUPLICATE_SUBJECT' });
      }
      seen.add(code);
    }
  });
export type StreamProfileUpsertInput = z.infer<typeof streamProfileUpsertSchema>;

export interface StreamProfileView {
  optionId: number;
  defaultThreshold: number;
  subjects: Array<{
    subjectCode: string;
    subjectNameAr?: string;
    coefficient: number;
    threshold: number | null;
  }>;
  updatedAt: string;
}

export interface AdminOrientationOptionView extends OrientationOptionView {
  targetStreamCode: string | null;
  targetStreamNameAr: string | null;
  targetSpecialtyCode: string | null;
  targetSpecialtyNameAr: string | null;
  profile: StreamProfileView | null;
}

export const desireItemInputSchema = z.object({
  rank: z.number().int().min(1).max(10),
  optionId: z.number().int().positive(),
});
export type DesireItemInput = z.infer<typeof desireItemInputSchema>;

export const desireChangeSourceSchema = z.enum(['GRID', 'ENTRY', 'IMPORT']);
export type DesireChangeSource = z.infer<typeof desireChangeSourceSchema>;

export interface DesireChangeView {
  id: number;
  studentId: number;
  changedAt: string;
  source: DesireChangeSource;
  before: DesireItemInput[];
  after: DesireItemInput[];
  reasonAr: string | null;
}

export const studentDesiresUpsertSchema = z
  .object({
    studentId: z.number().int().positive(),
    wishes: z.array(desireItemInputSchema).max(10),
    reasonAr: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((v, ctx) => {
    const ranks = new Set<number>();
    const options = new Set<number>();
    for (let i = 0; i < v.wishes.length; i++) {
      const w = v.wishes[i]!;
      if (ranks.has(w.rank)) {
        ctx.addIssue({ code: 'custom', path: ['wishes', i, 'rank'], message: 'DUPLICATE_RANK' });
      }
      if (options.has(w.optionId)) {
        ctx.addIssue({ code: 'custom', path: ['wishes', i, 'optionId'], message: 'DUPLICATE_OPTION' });
      }
      ranks.add(w.rank);
      options.add(w.optionId);
    }
    if (v.wishes.length > 0) {
      for (let expected = 1; expected <= v.wishes.length; expected++) {
        if (!ranks.has(expected)) {
          ctx.addIssue({ code: 'custom', path: ['wishes'], message: 'NON_CONTIGUOUS_RANKS' });
          break;
        }
      }
    }
  });
export type StudentDesiresUpsertInput = z.infer<typeof studentDesiresUpsertSchema>;

export const bulkDesiresUpsertSchema = z.object({
  items: z.array(studentDesiresUpsertSchema).min(1).max(1000),
});
export type BulkDesiresUpsertInput = z.infer<typeof bulkDesiresUpsertSchema>;

export const desiresClassQuerySchema = z.object({
  classId: z.coerce.number().int().positive(),
});
export type DesiresClassQuery = z.infer<typeof desiresClassQuerySchema>;

export const classDesiresUpsertSchema = z
  .object({
    source: z.enum(['GRID', 'ENTRY']).default('GRID'),
    items: z.array(studentDesiresUpsertSchema).max(200),
  })
  .superRefine((v, ctx) => {
    // One row per student: a repeated student would make the second row silently replace the first.
    const seen = new Set<number>();
    v.items.forEach((item, i) => {
      if (seen.has(item.studentId)) {
        ctx.addIssue({ code: 'custom', path: ['items', i, 'studentId'], message: 'DUPLICATE_STUDENT' });
      }
      seen.add(item.studentId);
    });
  });
export type ClassDesiresUpsertInput = z.infer<typeof classDesiresUpsertSchema>;
export type ClassDesiresUpsertRequest = z.input<typeof classDesiresUpsertSchema>;

export const unofferedOptionToggleSchema = z.object({
  optionId: z.number().int().positive(),
  enabled: z.boolean(),
});
export type UnofferedOptionToggleInput = z.infer<typeof unofferedOptionToggleSchema>;

export interface UnofferedOrientationOptionView extends OrientationOptionView {
  enabled: boolean;
  inUse: boolean;
}

export interface ClassDesiresCompletenessView {
  filled: number;
  total: number;
  missingStudents: Array<{ studentId: number; studentNameAr: string }>;
}

export interface ClassDesiresResponse {
  classId: number;
  classCode: string;
  levelCode: string;
  sourceStreamCode: string | null;
  students: StudentDesireView[];
  allowedOptions: OrientationOptionView[];
  unofferedOptions: UnofferedOrientationOptionView[];
  completeness: ClassDesiresCompletenessView;
}

export interface StudentDesireView {
  studentId: number;
  studentNameAr: string;
  classId: number;
  classCode: string;
  levelCode: string;
  sourceStreamCode: string | null;
  wishes: Array<{
    rank: number;
    optionId: number;
    optionNameAr: string;
    optionType: OrientationOptionType;
  }>;
}

export const levelStreamRuleSettingsSchema = z.object({
  admissionAverage: z.number().min(0).max(20),
  maxAge: z.number().int().min(10).max(30),
  maxRepeats: z.number().int().min(0).max(5),
});
export type LevelStreamRuleSettings = z.infer<typeof levelStreamRuleSettingsSchema>;

export const targetStreamCapacitySettingsSchema = z.object({
  classes: z.number().int().min(0).max(100),
  maxPerClass: z.number().int().min(0).max(100),
  reservedSeats: z.number().int().min(0).max(500),
  threshold: z.number().min(0).max(20).nullable().optional(),
});
export type TargetStreamCapacitySettings = z.infer<typeof targetStreamCapacitySettingsSchema>;

export const preOrientationSettingsBodySchema = z.object({
  levelStreamRules: z.record(z.string(), levelStreamRuleSettingsSchema).default({}),
  targetStreams: z.record(z.string(), targetStreamCapacitySettingsSchema).default({}),
  enabledUnofferedOptionIds: z.array(z.number().int().positive()).default([]),
});
export type PreOrientationSettingsBody = z.infer<typeof preOrientationSettingsBodySchema>;
export type PreOrientationSettingsBodyRequest = z.input<typeof preOrientationSettingsBodySchema>;

export const preOrientationSettingsUpsertSchema = z.object({
  body: preOrientationSettingsBodySchema,
  version: z.number().int().positive().optional(),
});
export type PreOrientationSettingsUpsertInput = z.infer<typeof preOrientationSettingsUpsertSchema>;
export type PreOrientationSettingsUpsertRequest = z.input<typeof preOrientationSettingsUpsertSchema>;

export interface PreOrientationSettingsView {
  body: PreOrientationSettingsBody;
  version: number;
  updatedAt: string | null;
}

const orientationOverrideFields = {
  studentId: z.number().int().positive(),
  phase: orientationOverridePhaseSchema,
  optionId: z.number().int().positive().nullable(),
  reasonAr: z.string().trim().min(1).max(500),
};

/** A STATUS override carries no option; PROPOSAL and PLACEMENT overrides need one. */
function refineOverrideOption(
  v: { phase: OrientationOverridePhase; optionId: number | null },
  ctx: z.RefinementCtx,
): void {
  if (v.phase === 'STATUS' && v.optionId !== null) {
    ctx.addIssue({ code: 'custom', path: ['optionId'], message: 'OPTION_NOT_ALLOWED_FOR_STATUS' });
  }
  if (v.phase !== 'STATUS' && v.optionId === null) {
    ctx.addIssue({ code: 'custom', path: ['optionId'], message: 'OPTION_REQUIRED' });
  }
}

export const orientationOverrideInputSchema = z
  .object(orientationOverrideFields)
  .superRefine(refineOverrideOption);
export type OrientationOverrideInput = z.infer<typeof orientationOverrideInputSchema>;

export const orientationOverrideDeleteSchema = z.object({
  studentId: z.number().int().positive(),
  phase: orientationOverridePhaseSchema,
});
export type OrientationOverrideDeleteInput = z.infer<typeof orientationOverrideDeleteSchema>;

/** `PUT /orientation/pre/overrides`: one override on the station's draft, guarded by the draft `version`. */
export const preOrientationOverrideUpsertSchema = z
  .object({
    ...orientationOverrideFields,
    station: orientationStationSchema,
    version: z.number().int().positive(),
  })
  .superRefine(refineOverrideOption);
export type PreOrientationOverrideUpsertInput = z.infer<typeof preOrientationOverrideUpsertSchema>;

/** `DELETE /orientation/pre/overrides/:overrideId?version=…`. */
export const preOrientationOverrideDeleteQuerySchema = z.object({
  version: z.coerce.number().int().positive(),
});
export type PreOrientationOverrideDeleteQuery = z.infer<typeof preOrientationOverrideDeleteQuerySchema>;

/** Answer to an override change: the draft's new version and every override it now carries. */
export interface PreOrientationOverridesResponse {
  draftVersion: number;
  overrides: OrientationOverrideView[];
}

export interface OrientationOverrideView {
  id?: number;
  studentId: number;
  phase: OrientationOverridePhase;
  optionId: number | null;
  reasonAr: string;
  updatedAt?: string;
}

export const preOrientationStationQuerySchema = z.object({
  station: orientationStationSchema.default('T1'),
});
export type PreOrientationStationQuery = z.infer<typeof preOrientationStationQuerySchema>;

export const preOrientationGenerateSchema = z.object({
  station: orientationStationSchema,
  force: z.boolean().default(false),
  version: z.number().int().positive().optional(),
});
export type PreOrientationGenerateInput = z.infer<typeof preOrientationGenerateSchema>;
export type PreOrientationGenerateRequest = z.input<typeof preOrientationGenerateSchema>;

export const preOrientationFinalizeSchema = z.object({
  station: orientationStationSchema,
  version: z.number().int().positive(),
});
export type PreOrientationFinalizeInput = z.infer<typeof preOrientationFinalizeSchema>;

export const preOrientationReopenSchema = z.object({
  station: orientationStationSchema,
  version: z.number().int().positive(),
});
export type PreOrientationReopenInput = z.infer<typeof preOrientationReopenSchema>;

export const preOrientationGroupSchema = z.object({
  station: orientationStationSchema,
  ruleId: z.number().int().positive(),
});
export type PreOrientationGroupInput = z.infer<typeof preOrientationGroupSchema>;

/** `clientSubmissionId` makes a retried request return the first interview instead of planning a second. */
export const preOrientationInterviewSchema = z.object({
  station: orientationStationSchema,
  ruleId: z.number().int().positive(),
  studentId: z.number().int().positive(),
  clientSubmissionId: z.string().uuid(),
});
export type PreOrientationInterviewInput = z.infer<typeof preOrientationInterviewSchema>;

/** What the settings form edits: the present level/streams and the STREAM options that need seats. */
export interface PreOrientationSettingsScope {
  levels: Array<{ key: string; levelCode: string; sourceStreamCode: string | null }>;
  streamOptions: Array<{ id: number; nameAr: string; levelCode: string; sourceStreamCode: string | null }>;
}

export interface PreOrientationWorkspaceResponse {
  station: OrientationStation;
  readiness: import('../domain/pre-orientation/readiness').PreOrientationReadinessItem[];
  settings: PreOrientationSettingsView;
  settingsScope: PreOrientationSettingsScope;
  draft: {
    id: number;
    status: OrientationDraftStatus;
    version: number;
    inputsVersion: string;
    generatedAt: string;
    finalizedAt: string | null;
    stale: boolean;
    lastFinalizedAt: string | null;
    inputs: import('../domain/pre-orientation/types').PreOrientationInput;
    result: import('../domain/pre-orientation/types').PreOrientationResult;
  } | null;
  overrides: OrientationOverrideView[];
  rules: Array<{ id: number; target: RuleTarget; textAr: string; diagnosisId: number; proposeGroup: boolean }>;
  diffFromF1: import('../domain/pre-orientation/diff').PreOrientationStationDiff | null;
  /** Existing interviews/follow-ups keyed by `${studentId}:${diagnosisId}`. */
  handledLinks?: Record<string, { interviewId?: number; followUpId?: number }>;
  /** Guidance groups already created from proposed groups, keyed by `ruleId`. */
  createdGroups?: Record<string, number>;
}
