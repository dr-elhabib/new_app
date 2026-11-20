import { z } from 'zod';
import type { SchoolType } from '../domain/enums';

export interface SubjectRow {
  code: string;
  nameAr: string;
  schoolTypes: SchoolType[];
}

export interface LevelRow {
  id: number;
  code: string;
  nameAr: string;
  schoolType: SchoolType;
  orderIndex: number;
}

export interface StreamRow {
  id: number;
  code: string;
  nameAr: string;
  levels?: string[];
}

export const subjectRowSchema = z.object({
  code: z.string(),
  nameAr: z.string(),
  schoolTypes: z.array(z.string()),
});

export const levelRowSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  nameAr: z.string(),
  schoolType: z.string(),
  orderIndex: z.number().int(),
});

export const streamRowSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  nameAr: z.string(),
  levels: z.array(z.string()).optional(),
});
