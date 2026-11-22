import { z } from 'zod';

// ── Resource CRUD schemas ───────────────────────────────────────────

export const createSupportStudentSchema = z.object({
  nameAr: z.string().min(1).max(255),
  url: z.string().nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileType: z.string().max(50).nullable().optional(),
});
export type CreateSupportStudentInput = z.infer<typeof createSupportStudentSchema>;

export const updateSupportStudentSchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
  url: z.string().nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileType: z.string().max(50).nullable().optional(),
});
export type UpdateSupportStudentInput = z.infer<typeof updateSupportStudentSchema>;

export const createSupportCounselorSchema = z.object({
  nameAr: z.string().min(1).max(255),
  url: z.string().nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileType: z.string().max(50).nullable().optional(),
});
export type CreateSupportCounselorInput = z.infer<typeof createSupportCounselorSchema>;

export const updateSupportCounselorSchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
  url: z.string().nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileType: z.string().max(50).nullable().optional(),
});
export type UpdateSupportCounselorInput = z.infer<typeof updateSupportCounselorSchema>;

export const createRequiredProcedureSchema = z.object({
  nameAr: z.string().min(1).max(255),
});
export type CreateRequiredProcedureInput = z.infer<typeof createRequiredProcedureSchema>;

export const updateRequiredProcedureSchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
});
export type UpdateRequiredProcedureInput = z.infer<typeof updateRequiredProcedureSchema>;

export const createDirectionShedSchema = z.object({
  nameAr: z.string().min(1).max(255),
});
export type CreateDirectionShedInput = z.infer<typeof createDirectionShedSchema>;

export const updateDirectionShedSchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
});
export type UpdateDirectionShedInput = z.infer<typeof updateDirectionShedSchema>;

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
}

export interface SupportCounselorDto {
  id: number;
  nameAr: string;
  url: string | null;
  fileName: string | null;
  fileType: string | null;
  adviserId?: number | null;
  isPublished?: boolean;
}

export interface RequiredProcedureDto {
  id: number;
  nameAr: string;
}

export interface DirectionShedDto {
  id: number;
  nameAr: string;
}
