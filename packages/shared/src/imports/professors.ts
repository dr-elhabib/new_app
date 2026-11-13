import { z } from 'zod';
import type { ImportColumn, ImportDefinition } from './types';

export function parseProfessorClasses(raw?: string | null): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const normalized = raw
    .replace(/(?:^|\s+)و\s+/gu, ' ')
    .replace(/[;,،\-/]+/gu, ' ')
    .trim();
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

export const professorImportColumns: ImportColumn[] = [
  {
    key: 'fullName',
    headers: ['اللقب والاسم', 'الاسم واللقب', 'اسم الأستاذ', 'اسم ولقب الأستاذ', 'الأستاذ', 'nom et prenom', 'nom'],
    required: true,
  },
  {
    key: 'subject',
    headers: ['المادة', 'مادة التدريس', 'مادة التخصص', 'التخصص', 'matiere', 'discipline', 'matière'],
    required: true,
  },
  {
    key: 'phone',
    headers: ['الهاتف', 'رقم الهاتف', 'الجوال', 'telephone', 'tel', 'phone'],
    required: false,
  },
  {
    key: 'email',
    headers: ['البريد الإلكتروني', 'البريد الالكتروني', 'الإيميل', 'الايميل', 'email', 'courriel'],
    required: false,
  },
  {
    key: 'classes',
    headers: ['الأقسام', 'الاقسام', 'الأفواج', 'الافواج', 'الاقسام المسندة', 'classes'],
    required: false,
  },
];

export const professorRowSchema = z.object({
  fullName: z.preprocess((v) => String(v ?? '').trim(), z.string().min(1, 'MISSING_NAME')),
  subject: z.preprocess((v) => String(v ?? '').trim(), z.string().min(1, 'MISSING_SUBJECT')),
  phone: z.preprocess((v) => {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    return String(v).trim();
  }, z.string().nullable().optional().default(null)),
  email: z.preprocess((v) => {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    return String(v).trim();
  }, z.string().nullable().optional().default(null)),
  classes: z.preprocess((v) => {
    if (Array.isArray(v)) return v;
    return parseProfessorClasses(v != null ? String(v) : null);
  }, z.array(z.string()).default([])),
});

export type ProfessorImportRow = z.infer<typeof professorRowSchema>;

export const professorImportDef: ImportDefinition<ProfessorImportRow> = {
  kind: 'PROFESSORS',
  columns: professorImportColumns,
  rowSchema: professorRowSchema,
};
