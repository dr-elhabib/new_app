import { z } from 'zod';

// ── 1. TC Categories ──────────────────────────────────────────────────

export const createTcCategorySchema = z.object({
  nameAr: z.string().min(1).max(100),
  code: z
    .string()
    .min(1)
    .max(20)
    .regex(/^[A-Z0-9_]+$/, 'يجب أن يتكون الرمز من أحرف لاتينية كبيرة وأرقام و _ فقط'),
  nameEn: z.string().min(1).max(100),
});
export type CreateTcCategoryInput = z.infer<typeof createTcCategorySchema>;

export const updateTcCategorySchema = z.object({
  nameAr: z.string().min(1).max(100).optional(),
  code: z
    .string()
    .min(1)
    .max(20)
    .regex(/^[A-Z0-9_]+$/, 'يجب أن يتكون الرمز من أحرف لاتينية كبيرة وأرقام و _ فقط')
    .optional(),
  nameEn: z.string().min(1).max(100).optional(),
});
export type UpdateTcCategoryInput = z.infer<typeof updateTcCategorySchema>;

export interface TcCategoryDto {
  id: number;
  nameAr: string;
  code: string;
  nameEn: string;
  archivedAt: string | null;
}

// ── 2. Audiences ──────────────────────────────────────────────────────

export const createAudienceSchema = z.object({
  nameAr: z.string().min(1).max(255),
});
export type CreateAudienceInput = z.infer<typeof createAudienceSchema>;

export const updateAudienceSchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
});
export type UpdateAudienceInput = z.infer<typeof updateAudienceSchema>;

export interface AudienceDto {
  id: number;
  nameAr: string;
  archivedAt: string | null;
}

// ── 3. General Objectives & Sub Objectives ───────────────────────────

export const createSubObjectiveSchema = z.object({
  contentAr: z.string().trim().min(1).max(500),
});
export type CreateSubObjectiveInput = z.infer<typeof createSubObjectiveSchema>;

export const updateSubObjectiveSchema = z.object({
  contentAr: z.string().trim().min(1).max(500).optional(),
});
export type UpdateSubObjectiveInput = z.infer<typeof updateSubObjectiveSchema>;

export interface SubObjectiveDto {
  id: number;
  objectiveId: number;
  contentAr: string;
  archivedAt: string | null;
}

export const createGeneralObjectiveSchema = z.object({
  contentAr: z.string().trim().min(1).max(500),
});
export type CreateGeneralObjectiveInput = z.infer<typeof createGeneralObjectiveSchema>;

export const updateGeneralObjectiveSchema = z.object({
  contentAr: z.string().trim().min(1).max(500).optional(),
});
export type UpdateGeneralObjectiveInput = z.infer<typeof updateGeneralObjectiveSchema>;

export interface GeneralObjectiveDto {
  id: number;
  contentAr: string;
  archivedAt: string | null;
  subObjectives?: SubObjectiveDto[];
}

// ── 4. Human Tools ────────────────────────────────────────────────────

export const createHumanToolSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  address: z.string().max(255).nullable().optional(),
});
export type CreateHumanToolInput = z.infer<typeof createHumanToolSchema>;

export const updateHumanToolSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  address: z.string().max(255).nullable().optional(),
});
export type UpdateHumanToolInput = z.infer<typeof updateHumanToolSchema>;

export interface HumanToolDto {
  id: number;
  firstName: string;
  lastName: string;
  address: string | null;
  archivedAt: string | null;
}

// ── 5. Card Diagnoses DTO ─────────────────────────────────────────────

export interface CardDiagnosisDto {
  id: number;
  titleAr: string;
  categoryAr: string;
  archivedAt?: string | null;
}


// ── 6. Official Text Categories ───────────────────────────────────────

export const createOfficialTextCategorySchema = z.object({
  nameAr: z.string().min(1).max(255),
});
export type CreateOfficialTextCategoryInput = z.infer<typeof createOfficialTextCategorySchema>;

export const updateOfficialTextCategorySchema = z.object({
  nameAr: z.string().min(1).max(255).optional(),
});
export type UpdateOfficialTextCategoryInput = z.infer<typeof updateOfficialTextCategorySchema>;

export interface OfficialTextCategoryDto {
  id: number;
  nameAr: string;
  archivedAt: string | null;
}

// ── 7. Official Texts ─────────────────────────────────────────────────

const officialTextFileUrlSchema = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => !v || /^https?:\/\/.+|^\/.+/.test(v), {
    message: 'يجب أن يبدأ رابط الملف بـ https:// أو http:// أو /',
  });

export const createOfficialTextSchema = z.object({
  number: z.string().min(1).max(50),
  titleAr: z.string().min(1).max(255),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'يجب أن يكون التاريخ بصيغة YYYY-MM-DD'),
  categoryId: z.number().int().positive(),
  fileUrl: officialTextFileUrlSchema.nullable().optional(),
  descriptionHtml: z.string().max(50000).nullable().optional(),
});
export type CreateOfficialTextInput = z.infer<typeof createOfficialTextSchema>;

export const updateOfficialTextSchema = z.object({
  number: z.string().min(1).max(50).optional(),
  titleAr: z.string().min(1).max(255).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'يجب أن يكون التاريخ بصيغة YYYY-MM-DD').optional(),
  categoryId: z.number().int().positive().optional(),
  fileUrl: officialTextFileUrlSchema.nullable().optional(),
  descriptionHtml: z.string().max(50000).nullable().optional(),
});
export type UpdateOfficialTextInput = z.infer<typeof updateOfficialTextSchema>;

export interface OfficialTextDto {
  id: number;
  number: string;
  titleAr: string;
  date: string;
  categoryId: number;
  fileUrl?: string | null;
  descriptionHtml?: string | null;
  category?: OfficialTextCategoryDto;
  archivedAt: string | null;
}

// ── Link Schemas ──────────────────────────────────────────────────────

export const cardLookupIdsSchema = z.object({
  ids: z.array(z.number().int().positive()),
});
export type CardLookupIdsInput = z.infer<typeof cardLookupIdsSchema>;
