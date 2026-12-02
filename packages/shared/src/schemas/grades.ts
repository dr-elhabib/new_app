import { z } from 'zod';
import { Term } from '../domain/enums';
import type { StoredTermAverage } from '../domain/term-average';

export const gradeTermSchema = z.enum([Term.T1, Term.T2, Term.T3]);
export type GradeTerm = z.infer<typeof gradeTermSchema>;

export interface GradeGridSubject {
  code: string;
  nameAr: string;
  coefficient?: number;
}

export interface GradeGridRow {
  studentId: number;
  fullName: string;
  marks: Record<string, number | 'ABS' | null>;
  /** The stored official term average (imported or typed); null when there is none. */
  average?: StoredTermAverage | null;
}

export interface GradeGrid {
  subjects: GradeGridSubject[];
  rows: GradeGridRow[];
}

export const batchGradeChangeSchema = z.object({
  studentId: z.number().int().positive(),
  subjectCode: z.string().min(1),
  mark: z.number().min(0).max(20).nullable(),
  isAbsent: z.boolean(),
});
export type BatchGradeChange = z.infer<typeof batchGradeChangeSchema>;

/** A typed official term average; `value: null` removes it, so the computed average is used again. */
export const batchAverageChangeSchema = z.object({
  studentId: z.number().int().positive(),
  value: z.number().min(0).max(20).nullable(),
});
export type BatchAverageChange = z.infer<typeof batchAverageChangeSchema>;

export const batchGradeSchema = z.object({
  term: gradeTermSchema,
  changes: z.array(batchGradeChangeSchema).max(500),
  averages: z.array(batchAverageChangeSchema).max(500).optional(),
});
export type BatchGradeInput = z.infer<typeof batchGradeSchema>;

export const gradeMatchItemSchema = z.object({
  rawName: z.string().min(1),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  studentId: z.number().int().positive().nullable(),
});
export type GradeMatchItem = z.infer<typeof gradeMatchItemSchema>;

export const saveGradeMatchesSchema = z.object({
  items: z.array(gradeMatchItemSchema),
});
export type SaveGradeMatchesInput = z.infer<typeof saveGradeMatchesSchema>;

export const lockTermSchema = z.object({
  term: gradeTermSchema,
});
export type LockTermInput = z.infer<typeof lockTermSchema>;
