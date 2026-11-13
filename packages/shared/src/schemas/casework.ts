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
