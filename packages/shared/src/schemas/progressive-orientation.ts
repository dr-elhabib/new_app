import { z } from 'zod';
import type { RuleTarget } from '../domain/findings';
import type {
  ProgressiveReadinessCode,
  ProgressiveReadinessItem,
} from '../domain/progressive-orientation/readiness';
import type {
  HandledState,
  ProgressiveOrientationResult,
} from '../domain/progressive-orientation/types';

export const progressiveStationSchema = z.enum(['T1', 'T1T2']);
export type ProgressiveDraftStatus = 'DRAFT' | 'FINAL';

export const progressiveStationQuerySchema = z.object({
  station: progressiveStationSchema.default('T1'),
});
export type ProgressiveStationQuery = z.infer<typeof progressiveStationQuerySchema>;

export const progressiveGenerateSchema = z.object({
  station: progressiveStationSchema,
  force: z.boolean().default(false),
  version: z.number().int().positive().optional(),
});
export type ProgressiveGenerateInput = z.infer<typeof progressiveGenerateSchema>;
export type ProgressiveGenerateRequest = z.input<typeof progressiveGenerateSchema>;

export const progressiveFinalizeSchema = z.object({
  station: progressiveStationSchema,
  version: z.number().int().positive(),
});
export type ProgressiveFinalizeInput = z.infer<typeof progressiveFinalizeSchema>;

export const progressiveReopenSchema = progressiveFinalizeSchema;
export type ProgressiveReopenInput = ProgressiveFinalizeInput;

export const progressiveNoteUpsertSchema = z.object({
  station: progressiveStationSchema,
  version: z.number().int().positive(),
  studentId: z.number().int().positive(),
  noteAr: z.string().trim().max(2000),
});
export type ProgressiveNoteUpsertInput = z.infer<typeof progressiveNoteUpsertSchema>;

export const progressiveGroupSchema = z.object({
  station: progressiveStationSchema,
  ruleId: z.number().int().positive(),
});
export type ProgressiveGroupInput = z.infer<typeof progressiveGroupSchema>;

export const progressiveInterviewSchema = z.object({
  station: progressiveStationSchema,
  ruleId: z.number().int().positive(),
  studentId: z.number().int().positive(),
  clientSubmissionId: z.string().uuid(),
});
export type ProgressiveInterviewInput = z.infer<typeof progressiveInterviewSchema>;

export const progressiveFollowUpSchema = progressiveInterviewSchema;
export type ProgressiveFollowUpInput = ProgressiveInterviewInput;

export interface ProgressiveNoteView {
  studentId: number;
  noteAr: string;
  updatedAt: string;
}

export interface ProgressiveDraftView {
  id: number;
  status: ProgressiveDraftStatus;
  version: number;
  inputsVersion: string;
  generatedAt: string;
  finalizedAt: string | null;
  stale: boolean;
  lastFinalizedAt: string | null;
  result: ProgressiveOrientationResult;
}

export interface HandledActionLink {
  interviewId?: number;
  followUpId?: number;
}

export interface ProgressiveWorkspaceResponse {
  station: z.infer<typeof progressiveStationSchema>;
  readiness: ProgressiveReadinessItem<ProgressiveReadinessCode>[];
  draft: ProgressiveDraftView | null;
  notes: ProgressiveNoteView[];
  handled: Record<string, HandledState>;
  handledLinks?: Record<string, HandledActionLink>;
  /** Guidance groups already created from proposed groups, keyed by `ruleId`. */
  createdGroups?: Record<string, number>;
  rules: Array<{
    id: number;
    target: RuleTarget;
    textAr: string;
    diagnosisId: number;
    proposeGroup: boolean;
  }>;
}
