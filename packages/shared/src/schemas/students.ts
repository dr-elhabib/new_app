import { z } from 'zod';

export const studentStatusSchema = z.enum(['ACTIVE', 'TRANSFERRED', 'REMOVED']);
export type StudentStatus = z.infer<typeof studentStatusSchema>;

export const studentSexSchema = z.enum(['M', 'F']);
export type StudentSex = z.infer<typeof studentSexSchema>;

export const schoolingSystemSchema = z.enum(['EXTERNAL', 'HALF_BOARD', 'BOARDING']);
export type SchoolingSystem = z.infer<typeof schoolingSystemSchema>;

export const studentRowViewSchema = z.object({
  id: z.number().int(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  fullName: z.string(),
  birthDate: z.string(),
  sex: studentSexSchema,
  classId: z.number().int().nullable(),
  classCode: z.string().nullable(),
  repeating: z.boolean(),
  status: studentStatusSchema,
  schoolingSystem: schoolingSystemSchema.nullable().optional(),
  isClassLeader: z.boolean().optional(),
});
export type StudentRow = z.infer<typeof studentRowViewSchema>;

export const studentEnrollmentHistorySchema = z.object({
  id: z.number().int(),
  schoolYearId: z.number().int(),
  yearName: z.string(),
  classId: z.number().int(),
  classCode: z.string(),
  repeating: z.boolean(),
  schoolingSystem: schoolingSystemSchema.optional().nullable(),
  isClassLeader: z.boolean().optional().nullable(),
  enrolledOn: z.string().optional().nullable(),
  repeatCount: z.number().int().optional().nullable(),
});
export type StudentEnrollmentHistory = z.infer<typeof studentEnrollmentHistorySchema>;

export const createStudentSchema = z.object({
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  fullName: z.string().min(2, 'الاسم الكامل مطلوب'),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'صيغة التاريخ YYYY-MM-DD غير صالحة'),
  sex: studentSexSchema,
  placeOfBirth: z.string().optional().nullable(),
  classId: z.number().int({ message: 'القسم مطلوب' }),
  schoolingSystem: schoolingSystemSchema.default('EXTERNAL'),
  repeating: z.boolean().default(false),
  repeatCount: z.number().int().min(0).default(0),
  isClassLeader: z.boolean().default(false),
  enrolledOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  isFatherOrphan: z.boolean().default(false),
  isMotherOrphan: z.boolean().default(false),
  isNeedy: z.boolean().default(false),
  fatherProfession: z.string().optional().nullable(),
  motherProfession: z.string().optional().nullable(),
  tutorName: z.string().optional().nullable(),
  tutorPhone: z.string().optional().nullable(),
  tutorEmail: z.string().email().optional().nullable().or(z.literal('')),
  hasChronicDisease: z.boolean().default(false),
  healthNotes: z.string().optional().nullable(),
  specialNeeds: z.string().optional().nullable(),
});
export type CreateStudentInput = z.infer<typeof createStudentSchema>;

export const updateStudentSchema = createStudentSchema.partial().extend({
  isOrphan: z.boolean().nullable().optional(),
});
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

export const studentDetailViewSchema = studentRowViewSchema.extend({
  placeOfBirth: z.string().nullable().optional(),
  isFatherOrphan: z.boolean().optional(),
  isMotherOrphan: z.boolean().optional(),
  isNeedy: z.boolean().optional(),
  fatherProfession: z.string().nullable().optional(),
  motherProfession: z.string().nullable().optional(),
  tutorName: z.string().nullable().optional(),
  tutorPhone: z.string().nullable().optional(),
  tutorEmail: z.string().nullable().optional(),
  hasChronicDisease: z.boolean().optional(),
  specialNeeds: z.string().nullable(),
  healthNotes: z.string().nullable(),
  isOrphan: z.boolean().nullable(),
  leftOn: z.string().nullable(),
  enrolledOn: z.string().nullable().optional(),
  repeatCount: z.number().int().nullable().optional(),
  enrollments: z.array(studentEnrollmentHistorySchema),
});
export type StudentDetail = z.infer<typeof studentDetailViewSchema>;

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
  classId: number | null;
  classCode: string | null;
  status: StudentStatus;
}

export const restoreStudentSchema = z.object({});
export type RestoreStudentInput = z.infer<typeof restoreStudentSchema>;
