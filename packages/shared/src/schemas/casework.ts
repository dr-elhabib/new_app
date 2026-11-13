import { z } from 'zod';

export const diagnosisSupportSchema = z.object({
  key: z.string().min(1),
  titleAr: z.string().min(1),
  bodyAr: z.string().min(1),
});
export type DiagnosisSupport = z.infer<typeof diagnosisSupportSchema>;

export const createDiagnosisSchema = z.object({
  categoryAr: z.string().min(1).max(100),
  titleAr: z.string().min(1).max(255),
  descriptionAr: z.string().nullable().optional(),
  supports: z.array(diagnosisSupportSchema).default([]),
  legalProcedures: z.array(z.string()).default([]),
  directions: z.array(z.string()).default([]),
});
export type CreateDiagnosisInput = z.infer<typeof createDiagnosisSchema>;

export const updateDiagnosisSchema = z.object({
  categoryAr: z.string().min(1).max(100).optional(),
  titleAr: z.string().min(1).max(255).optional(),
  descriptionAr: z.string().nullable().optional(),
  supports: z.array(diagnosisSupportSchema).optional(),
  legalProcedures: z.array(z.string()).optional(),
  directions: z.array(z.string()).optional(),
});
export type UpdateDiagnosisInput = z.infer<typeof updateDiagnosisSchema>;

export const adviserSupportCreateSchema = z.object({
  diagnosisId: z.number().int().positive().nullable().optional(),
  titleAr: z.string().min(1).max(255),
  bodyAr: z.string().min(1),
});
export type AdviserSupportCreateInput = z.infer<typeof adviserSupportCreateSchema>;

export const adviserSupportUpdateSchema = z.object({
  titleAr: z.string().min(1).max(255).optional(),
  bodyAr: z.string().min(1).optional(),
});
export type AdviserSupportUpdateInput = z.infer<typeof adviserSupportUpdateSchema>;

export interface MergedSupportItem {
  id?: number;
  key: string;
  titleAr: string;
  bodyAr: string;
  origin: 'OFFICIAL' | 'MINE';
  suggestionStatus?: 'PENDING' | 'ACCEPTED' | 'DECLINED' | null;
}

export interface DiagnosisView {
  id: number;
  categoryAr: string;
  titleAr: string;
  descriptionAr: string | null;
  version: number;
  supports: MergedSupportItem[];
  legalProcedures: string[];
  directions: string[];
}

export interface DiagnosisSnapshot {
  id: number;
  version: number;
  titleAr: string;
  categoryAr: string;
  supports: DiagnosisSupport[];
}

export interface AdviserSupportDto {
  id: number;
  adviserId: number;
  diagnosisId: number | null;
  titleAr: string;
  bodyAr: string;
  suggestedAt: string | null;
  suggestionStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED' | null;
  createdAt: string;
}

export const interviewKindEnum = z.enum(['INDIVIDUAL', 'GROUP']);
export type InterviewKind = z.infer<typeof interviewKindEnum>;

export const interviewStatusEnum = z.enum(['SCHEDULED', 'DONE', 'CANCELLED']);
export type InterviewStatus = z.infer<typeof interviewStatusEnum>;

export const interviewOutcomeEnum = z.enum(['RESOLVED', 'CONTINUE', 'REFERRED']);
export type InterviewOutcome = z.infer<typeof interviewOutcomeEnum>;

export const interviewAttendanceItemSchema = z.object({
  studentId: z.number().int().positive(),
  present: z.boolean().default(true),
});
export type InterviewAttendanceItem = z.infer<typeof interviewAttendanceItemSchema>;

export const interviewCreateSchema = z.object({
  kind: interviewKindEnum.default('INDIVIDUAL'),
  studentId: z.number().int().positive().nullable().optional(),
  groupId: z.number().int().positive().nullable().optional(),
  studentIds: z.array(z.number().int().positive()).optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  diagnosisId: z.number().int().positive().nullable().optional(),
  notes: z.string().nullable().optional(),
  confidentialNotes: z.string().nullable().optional(),
  clientSubmissionId: z.string().uuid().nullable().optional(),
});
export type InterviewCreateInput = z.infer<typeof interviewCreateSchema>;

export const interviewUpdateSchema = z.object({
  scheduledAt: z.string().datetime().nullable().optional(),
  diagnosisId: z.number().int().positive().nullable().optional(),
  notes: z.string().nullable().optional(),
  confidentialNotes: z.string().nullable().optional(),
  outcome: interviewOutcomeEnum.nullable().optional(),
  nextStep: z.string().nullable().optional(),
});
export type InterviewUpdateInput = z.infer<typeof interviewUpdateSchema>;

export const interviewConductSchema = z.object({
  conductedAt: z.string().datetime().optional(),
  tickedSupportKeys: z.array(z.string()).default([]),
  notes: z.string().nullable().optional(),
  confidentialNotes: z.string().nullable().optional(),
  outcome: interviewOutcomeEnum,
  nextStep: z.string().nullable().optional(),
  attendance: z.array(interviewAttendanceItemSchema).optional(),
});
export type InterviewConductInput = z.infer<typeof interviewConductSchema>;

export interface InterviewAttendanceView {
  studentId: number;
  present: boolean;
  fullName?: string;
}

export interface InterviewView {
  id: number;
  adviserId: number;
  schoolYearId: number;
  number: number;
  formattedNumber?: string;
  kind: InterviewKind;
  studentId: number | null;
  groupId: number | null;
  scheduledAt: string | null;
  conductedAt: string | null;
  status: InterviewStatus;
  diagnosisSnapshot: DiagnosisSnapshot | null;
  tickedSupportKeys: string[];
  notes: string | null;
  confidentialNotes?: string | null;
  outcome: InterviewOutcome | null;
  nextStep: string | null;
  followUpId: number | null;
  clientSubmissionId: string | null;
  attendance?: InterviewAttendanceView[];
  student?: {
    id: number;
    fullName: string;
    normalizedName: string;
    classCode?: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export type InterviewExport = Omit<InterviewView, 'confidentialNotes'>;

