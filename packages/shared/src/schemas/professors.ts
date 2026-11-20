import { z } from 'zod';
import { type SchoolSlot, schoolSlotSchema } from '../domain/calendar';

export interface ProfessorRow {
  id: number;
  fullName: string;
  subjectCode: string;
  subjectNameAr?: string;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  isCoordinator: boolean;
  freeSlots: SchoolSlot[];
  classCodes: string[];
}

export const patchProfessorSchema = z.object({
  fullName: z.string().min(1).optional(),
  phone: z.string().nullable().optional(),
  email: z.string().email().nullable().or(z.literal('')).optional(),
  isActive: z.boolean().optional(),
  isCoordinator: z.boolean().optional(),
  freeSlots: z.array(schoolSlotSchema).optional(),
});

export type PatchProfessorInput = z.infer<typeof patchProfessorSchema>;

export const createProfessorSchema = z.object({
  fullName: z.string().min(1, 'اسم الأستاذ مطلوب'),
  subjectCode: z.string().min(1, 'المادة مطلوبة'),
  phone: z.string().nullable().optional(),
  email: z.string().email().nullable().or(z.literal('')).optional(),
  isActive: z.boolean().default(true),
  isCoordinator: z.boolean().default(false),
  classIds: z.array(z.number().int().positive()).optional(),
});

export type CreateProfessorInput = z.infer<typeof createProfessorSchema>;

export const assignClassesSchema = z.object({
  classIds: z.array(z.number().int().positive()),
});

export type AssignClassesInput = z.infer<typeof assignClassesSchema>;
