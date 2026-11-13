import { z } from 'zod';
import { normalizeArabic } from '../text/normalize';
import { parseExcelDate } from '../text/parse';
import type { ImportColumn, ImportDefinition } from './types';

export const studentImportColumns: ImportColumn[] = [
  {
    key: 'matricule',
    headers: ['رقم التعريف', 'رقم التسجيل', 'رقم التلميذ', 'الرقم المدرسي', 'matricule', 'id'],
    required: false,
  },
  {
    key: 'fullName',
    headers: ['اللقب والاسم', 'الاسم واللقب', 'اسم ولقب التلميذ', 'اسم التلميذ', 'التلميذ', 'nom et prenom'],
    required: true,
  },
  {
    key: 'birthDate',
    headers: ['تاريخ الميلاد', 'تاريخ الازدياد', 'الميلاد', 'date de naissance'],
    required: true,
  },
  {
    key: 'sex',
    headers: ['الجنس', 'النوع', 'sexe', 'genre'],
    required: true,
  },
  {
    key: 'classLabel',
    headers: ['القسم', 'الفوج', 'الفوج التربوي', 'classe'],
    required: true,
  },
  {
    key: 'repeating',
    headers: ['معيد', 'الإعادة', 'الاعادة', 'صفة التلميذ', 'redoublant'],
    required: false,
  },
];

export const studentRowSchema = z.object({
  matricule: z.preprocess((v) => {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    return String(v).trim();
  }, z.string().nullable().optional().default(null)),
  fullName: z.preprocess((v) => String(v ?? '').trim(), z.string().min(1, 'MISSING_NAME')),
  birthDate: z.preprocess(
    // A missing date must fail the regex (INVALID_DATE), not the type check ("Expected string").
    (v) => parseExcelDate(v) ?? '',
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'INVALID_DATE'),
  ),
  sex: z.preprocess((v) => {
    if (typeof v === 'string') {
      const s = normalizeArabic(v.trim());
      if (s === 'ذكر' || s.toUpperCase() === 'M' || s.toUpperCase() === 'MASCULIN') return 'M';
      if (
        s === 'انثي' ||
        s === 'انثى' ||
        s === 'أنثى' ||
        s.startsWith('انث') ||
        s.toUpperCase() === 'F' ||
        s.toUpperCase() === 'FEMININ'
      )
        return 'F';
    }
    return v;
  }, z.enum(['M', 'F'])),
  classLabel: z.preprocess((v) => String(v ?? '').trim(), z.string().min(1, 'MISSING_CLASS')),
  repeating: z.preprocess((v) => {
    if (v === true || v === false) return v;
    if (typeof v === 'number') return v === 1;
    if (typeof v === 'string') {
      const s = normalizeArabic(v.trim());
      if (
        s === 'نعم' ||
        s === '1' ||
        s.toLowerCase() === 'x' ||
        s.toLowerCase() === 'oui' ||
        s.toLowerCase() === 'yes'
      )
        return true;
      if (
        s === 'لا' ||
        s === '0' ||
        s.toLowerCase() === 'non' ||
        s.toLowerCase() === 'no' ||
        s === ''
      )
        return false;
    }
    return false;
  }, z.boolean().default(false)),
});

export type StudentImportRow = z.infer<typeof studentRowSchema>;

export const studentImportDef: ImportDefinition<StudentImportRow> = {
  kind: 'STUDENTS',
  columns: studentImportColumns,
  rowSchema: studentRowSchema,
};
