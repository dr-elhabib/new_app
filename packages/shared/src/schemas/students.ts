import { z } from 'zod';

export const studentStatusSchema = z.enum(['ACTIVE', 'TRANSFERRED', 'REMOVED']);
export type StudentStatus = z.infer<typeof studentStatusSchema>;

export const studentSexSchema = z.enum(['M', 'F']);
export type StudentSex = z.infer<typeof studentSexSchema>;

export const studentRowViewSchema = z.object({
  id: z.number().int(),
  matricule: z.string().nullable(),
  fullName: z.string(),
  birthDate: z.string(),
  sex: studentSexSchema,
  classId: z.number().int().nullable(),
  classCode: z.string().nullable(),
  repeating: z.boolean(),
  status: studentStatusSchema,
});
export type StudentRow = z.infer<typeof studentRowViewSchema>;

export const studentEnrollmentHistorySchema = z.object({
  id: z.number().int(),
  schoolYearId: z.number().int(),
  yearName: z.string(),
  classId: z.number().int(),
  classCode: z.string(),
  repeating: z.boolean(),
});
export type StudentEnrollmentHistory = z.infer<typeof studentEnrollmentHistorySchema>;

export const studentDetailViewSchema = studentRowViewSchema.extend({
  specialNeeds: z.string().nullable(),
  healthNotes: z.string().nullable(),
  isOrphan: z.boolean().nullable(),
  leftOn: z.string().nullable(),
  enrollments: z.array(studentEnrollmentHistorySchema),
});
export type StudentDetail = z.infer<typeof studentDetailViewSchema>;

export const updateStudentSchema = z.object({
  fullName: z.string().min(1).optional(),
  matricule: z.string().nullable().optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sex: studentSexSchema.optional(),
  specialNeeds: z.string().nullable().optional(),
  healthNotes: z.string().nullable().optional(),
  isOrphan: z.boolean().nullable().optional(),
});
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

export const changeClassSchema = z.object({
  classId: z.number().int(),
});
export type ChangeClassInput = z.infer<typeof changeClassSchema>;

export const removeStudentSchema = z.object({
  kind: z.enum(['TRANSFERRED', 'REMOVED']),
  leftOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type RemoveStudentInput = z.infer<typeof removeStudentSchema>;

/** One row of the home page's quick search (`GET /api/students/search`). */
export interface StudentSearchResult {
  id: number;
  fullName: string;
  matricule: string | null;
  classId: number | null;
  classCode: string | null;
  status: StudentStatus;
}

export const restoreStudentSchema = z.object({});
export type RestoreStudentInput = z.infer<typeof restoreStudentSchema>;
