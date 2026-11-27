import { z } from 'zod';

// ── Resource CRUD schemas ───────────────────────────────────────────

export const createSupportStudentSchema = z.object({
  nameAr: z.string().min(1).max(255),
  url: z.string().nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileType: z.string().max(50).nullable().optional(),
  description: z.string().nullable().optional(),
  sec1Title: z.string().max(150).nullable().optional(),
  sec1Desc: z.string().nullable().optional(),
  sec2Title: z.string().max(150).nullable().optional(),
  sec2Desc: z.string().nullable().optional(),
  notice: z.string().nullable().optional(),
});
export type CreateSupportStudentInput = z.infer<typeof createSupportStudentSchema>;

export const updateSupportStudentSchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
  url: z.string().nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileType: z.string().max(50).nullable().optional(),
  description: z.string().nullable().optional(),
  sec1Title: z.string().max(150).nullable().optional(),
  sec1Desc: z.string().nullable().optional(),
  sec2Title: z.string().max(150).nullable().optional(),
  sec2Desc: z.string().nullable().optional(),
  notice: z.string().nullable().optional(),
});
export type UpdateSupportStudentInput = z.infer<typeof updateSupportStudentSchema>;

export const createSupportCounselorSchema = z.object({
  nameAr: z.string().min(1).max(255),
  url: z.string().nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileType: z.string().max(50).nullable().optional(),
  description: z.string().nullable().optional(),
  sec1Title: z.string().max(150).nullable().optional(),
  sec1Desc: z.string().nullable().optional(),
  sec2Title: z.string().max(150).nullable().optional(),
  sec2Desc: z.string().nullable().optional(),
  notice: z.string().nullable().optional(),
});
export type CreateSupportCounselorInput = z.infer<typeof createSupportCounselorSchema>;

export const updateSupportCounselorSchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
  url: z.string().nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileType: z.string().max(50).nullable().optional(),
  description: z.string().nullable().optional(),
  sec1Title: z.string().max(150).nullable().optional(),
  sec1Desc: z.string().nullable().optional(),
  sec2Title: z.string().max(150).nullable().optional(),
  sec2Desc: z.string().nullable().optional(),
  notice: z.string().nullable().optional(),
});
export type UpdateSupportCounselorInput = z.infer<typeof updateSupportCounselorSchema>;

export const createRequiredProcedureSchema = z.object({
  nameAr: z.string().min(1).max(255),
  badge: z.string().max(100).nullable().optional(),
  description: z.string().nullable().optional(),
  party: z.string().max(150).nullable().optional(),
  timing: z.string().max(100).nullable().optional(),
  registry: z.string().max(150).nullable().optional(),
  steps: z.array(z.string()).nullable().optional(),
  notice: z.string().nullable().optional(),
});
export type CreateRequiredProcedureInput = z.infer<typeof createRequiredProcedureSchema>;

export const updateRequiredProcedureSchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
  badge: z.string().max(100).nullable().optional(),
  description: z.string().nullable().optional(),
  party: z.string().max(150).nullable().optional(),
  timing: z.string().max(100).nullable().optional(),
  registry: z.string().max(150).nullable().optional(),
  steps: z.array(z.string()).nullable().optional(),
  notice: z.string().nullable().optional(),
});
export type UpdateRequiredProcedureInput = z.infer<typeof updateRequiredProcedureSchema>;

export const createDirectionShedSchema = z.object({
  nameAr: z.string().min(1).max(255),
  badge: z.string().max(100).nullable().optional(),
  badgeSub: z.string().max(255).nullable().optional(),
  description: z.string().nullable().optional(),
  goal: z.string().max(150).nullable().optional(),
  method: z.string().max(150).nullable().optional(),
  tool: z.string().max(150).nullable().optional(),
  axesTitle: z.string().max(150).nullable().optional(),
  axes: z.array(z.string()).nullable().optional(),
  tip: z.string().nullable().optional(),
});
export type CreateDirectionShedInput = z.infer<typeof createDirectionShedSchema>;

export const updateDirectionShedSchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
  badge: z.string().max(100).nullable().optional(),
  badgeSub: z.string().max(255).nullable().optional(),
  description: z.string().nullable().optional(),
  goal: z.string().max(150).nullable().optional(),
  method: z.string().max(150).nullable().optional(),
  tool: z.string().max(150).nullable().optional(),
  axesTitle: z.string().max(150).nullable().optional(),
  axes: z.array(z.string()).nullable().optional(),
  tip: z.string().nullable().optional(),
});
export type UpdateDirectionShedInput = z.infer<typeof updateDirectionShedSchema>;

export const createDiagnosisCategorySchema = z.object({
  nameAr: z.string().min(1).max(100),
  description: z.string().nullable().optional(),
});
export type CreateDiagnosisCategoryInput = z.infer<typeof createDiagnosisCategorySchema>;

export const updateDiagnosisCategorySchema = z.object({
  nameAr: z.string().min(1).max(100).optional(),
  description: z.string().nullable().optional(),
});
export type UpdateDiagnosisCategoryInput = z.infer<typeof updateDiagnosisCategorySchema>;

// ── Link schemas (attach/detach resources to a diagnosis) ───────────

export const diagnosisResourceIdsSchema = z.object({
  ids: z.array(z.number().int().positive()),
});
export type DiagnosisResourceIdsInput = z.infer<typeof diagnosisResourceIdsSchema>;

// ── View DTOs ───────────────────────────────────────────────────────

export interface SupportStudentDto {
  id: number;
  nameAr: string;
  url: string | null;
  fileName: string | null;
  fileType: string | null;
  adviserId?: number | null;
  isPublished?: boolean;
  description?: string | null;
  sec1Title?: string | null;
  sec1Desc?: string | null;
  sec2Title?: string | null;
  sec2Desc?: string | null;
  notice?: string | null;
}

export interface SupportCounselorDto {
  id: number;
  nameAr: string;
  url: string | null;
  fileName: string | null;
  fileType: string | null;
  adviserId?: number | null;
  isPublished?: boolean;
  description?: string | null;
  sec1Title?: string | null;
  sec1Desc?: string | null;
  sec2Title?: string | null;
  sec2Desc?: string | null;
  notice?: string | null;
}

export interface RequiredProcedureDto {
  id: number;
  nameAr: string;
  badge?: string | null;
  description?: string | null;
  party?: string | null;
  timing?: string | null;
  registry?: string | null;
  steps?: string[] | null;
  notice?: string | null;
}

export interface DirectionShedDto {
  id: number;
  nameAr: string;
  badge?: string | null;
  badgeSub?: string | null;
  description?: string | null;
  goal?: string | null;
  method?: string | null;
  tool?: string | null;
  axesTitle?: string | null;
  axes?: string[] | null;
  tip?: string | null;
}

export interface DiagnosisCategoryDto {
  id: number;
  nameAr: string;
  description: string | null;
}
