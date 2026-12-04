import { z } from 'zod';
import { schoolSlotSchema } from '../domain/calendar';

export const classRowViewSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  level: z.string(),
  stream: z.string().nullable(),
  levelId: z.number().int(),
  levelNameAr: z.string(),
  streamId: z.number().int().nullable(),
  streamNameAr: z.string().nullable(),
  specialtyId: z.number().int().nullable(),
  specialtyNameAr: z.string().nullable(),
  pendingSpecialty: z
    .object({
      id: z.number().int(),
      nameAr: z.string(),
    })
    .nullable(),
  headcount: z.number().int(),
  repeaters: z.number().int(),
  girls: z.number().int(),
  boys: z.number().int(),
});
export type ClassRow = z.infer<typeof classRowViewSchema>;

export const classProfessorSchema = z.object({
  id: z.number().int(),
  fullName: z.string(),
  subjectCode: z.string(),
});
export type ClassProfessor = z.infer<typeof classProfessorSchema>;

export const classDetailViewSchema = classRowViewSchema.extend({
  headTeacher: z
    .object({
      id: z.number().int(),
      fullName: z.string(),
    })
    .nullable(),
  presidentStudent: z
    .object({
      id: z.number().int(),
      fullName: z.string(),
    })
    .nullable(),
  breakSlots: z.array(schoolSlotSchema),
  professors: z.array(classProfessorSchema),
});
export type ClassDetail = z.infer<typeof classDetailViewSchema>;

export const patchClassSchema = z.object({
  headTeacherProfessorId: z.number().int().nullable().optional(),
  presidentStudentId: z.number().int().nullable().optional(),
  specialtyId: z.number().int().nullable().optional(),
  breakSlots: z
    .array(schoolSlotSchema)
    .optional()
    .refine(
      (slots) => {
        if (!slots) return true;
        const set = new Set<string>();
        for (const s of slots) {
          const key = `${s.day}-${s.period}`;
          if (set.has(key)) return false;
          set.add(key);
        }
        return true;
      },
      { message: 'DUPLICATE_BREAK_SLOT' },
    ),
});
export type PatchClassInput = z.infer<typeof patchClassSchema>;

export const archiveClassSchema = z.object({
  moveStudentsTo: z.number().int().nullable().optional(),
});
export type ArchiveClassInput = z.infer<typeof archiveClassSchema>;

export const createClassSchema = z.object({
  code: z.string().min(1, 'رمز القسم مطلوب'),
});
export type CreateClassInput = z.infer<typeof createClassSchema>;
