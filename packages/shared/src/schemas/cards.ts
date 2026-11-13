import { z } from 'zod';
import { SchoolType } from '../domain/enums';

export const cardStepKindSchema = z.enum([
  'MANUAL',
  'SCREEN_LINK',
  'DOWNLOAD',
  'RUN_ANALYSIS',
  'LESSON_PLAN',
]);
export type CardStepKind = z.infer<typeof cardStepKindSchema>;

export const schoolTypeOrAllSchema = z.enum([
  SchoolType.PRIMARY,
  SchoolType.MIDDLE,
  SchoolType.SECONDARY,
  'ALL',
]);
export type SchoolTypeOrAll = z.infer<typeof schoolTypeOrAllSchema>;

export const publicationTargetSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ALL') }),
  z.object({ kind: z.literal('SCHOOL_TYPE'), schoolType: z.nativeEnum(SchoolType) }),
  z.object({ kind: z.literal('ADVISERS'), userIds: z.array(z.number().int().positive()) }),
]);
export type PublicationTarget = z.infer<typeof publicationTargetSchema>;

export interface PublishReport {
  copied: number;
  notified: number;
  skipped: number;
}

export interface CardChangelogEntry {
  version: number;
  noteAr: string;
  at: string;
}

export const cardStepSchema = z.object({
  position: z.number().int().min(1),
  titleAr: z.string().min(1).max(255),
  kind: cardStepKindSchema,
  target: z.string().max(200).nullable().optional(),
  dependsOnPositions: z.array(z.number().int().min(1)).default([]),
});

export type CardStepInput = z.infer<typeof cardStepSchema>;

export const createCardSchema = z.object({
  code: z
    .string()
    .min(1)
    .max(30)
    .regex(/^[A-Z0-9_]+$/, 'يجب أن يتكون الرمز من أحرف لاتينية كبيرة وأرقام و _ فقط'),
  titleAr: z.string().min(1).max(255),
  category: z.string().min(1).max(40),
  audience: schoolTypeOrAllSchema,
  isPermanent: z.boolean().default(false),
  defaultStartOffsetDays: z.number().int().default(0),
  defaultDurationDays: z.number().int().positive().default(7),
  steps: z.array(cardStepSchema).default([]),
});

export type CreateCardInput = z.infer<typeof createCardSchema>;

export const updateCardSchema = z.object({
  titleAr: z.string().min(1).max(255),
  category: z.string().min(1).max(40),
  audience: schoolTypeOrAllSchema,
  isPermanent: z.boolean().default(false),
  defaultStartOffsetDays: z.number().int().default(0),
  defaultDurationDays: z.number().int().positive().default(7),
  steps: z.array(cardStepSchema),
});
export type UpdateCardInput = z.infer<typeof updateCardSchema>;

export const publishCardSchema = z.object({
  noteAr: z.string().min(1).max(500),
  target: publicationTargetSchema,
});
export type PublishCardInput = z.infer<typeof publishCardSchema>;

export interface ReferenceCardStepDto {
  id: number;
  position: number;
  titleAr: string;
  kind: CardStepKind;
  target: string | null;
  dependsOnPositions: number[];
}

export interface ReferenceCardDto {
  id: number;
  code: string;
  titleAr: string;
  category: string;
  audience: SchoolTypeOrAll;
  isPermanent: boolean;
  defaultStartOffsetDays: number;
  defaultDurationDays: number;
  version: number;
  publishedVersion: number | null;
  changelog: CardChangelogEntry[];
  archivedAt: string | null;
  steps: ReferenceCardStepDto[];
}
