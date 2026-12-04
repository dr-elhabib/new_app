import { z } from 'zod';

export const specialtyViewSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  streamCode: z.string(),
  streamNameAr: z.string(),
  nameAr: z.string(),
  nameVariants: z.array(z.string()),
  orderIndex: z.number().int(),
  retired: z.boolean(),
});
export type SpecialtyView = z.infer<typeof specialtyViewSchema>;

export const adminSpecialtyInputSchema = z.object({
  streamCode: z.enum(['TM', 'LE']),
  code: z.string().trim().min(1).max(20),
  nameAr: z.string().trim().min(1).max(100),
  nameVariants: z.array(z.string().trim().min(1)).min(1).max(10),
  orderIndex: z.number().int().min(0),
});
export type AdminSpecialtyInput = z.infer<typeof adminSpecialtyInputSchema>;

export const adviserSpecialtiesInputSchema = z.object({
  specialtyIds: z
    .array(z.number().int().positive())
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'DUPLICATE_SPECIALTY_ID',
    }),
});
export type AdviserSpecialtiesInput = z.infer<typeof adviserSpecialtiesInputSchema>;

/** `GET /api/profile/specialties` — the specialty ids the adviser's establishment offers. */
export interface AdviserSpecialtiesView {
  offered: number[];
}

/** `PUT /api/profile/specialties` — the saved offer and how many classes took a specialty automatically. */
export interface AdviserSpecialtiesSaveResult extends AdviserSpecialtiesView {
  filledClasses: number;
}
