import { z } from 'zod';
import type { SchoolType } from '../domain/enums';
import { schoolingSystemSchema, type SchoolingSystem } from '../schemas/students';
import { normalizeArabic } from '../text/normalize';
import { parseExcelDate } from '../text/parse';
import type { ImportColumn, ImportDefinition } from './types';

export const studentImportColumns: ImportColumn[] = [
  {
    key: 'fullName',
    headers: ['اللقب والاسم', 'الاسم واللقب', 'اسم ولقب التلميذ', 'اسم التلميذ', 'التلميذ', 'nom et prenom'],
    required: false,
  },
  {
    key: 'lastName',
    headers: ['اللقب', 'nom'],
    required: false,
  },
  {
    key: 'firstName',
    headers: ['الاسم', 'prenom', 'prénom'],
    required: false,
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
    required: false,
  },
  {
    key: 'yearLabel',
    headers: ['السنة', 'المستوى', 'niveau', 'année'],
    required: false,
  },
  {
    key: 'stream',
    headers: ['الشعبة', 'الجذع', 'المسار', 'الجذع المشترك', 'filiere', 'branche'],
    required: false,
  },
  {
    key: 'repeating',
    headers: ['معيد', 'الإعادة', 'الاعادة', 'صفة التلميذ', 'redoublant'],
    required: false,
  },
  {
    key: 'placeOfBirth',
    headers: ['مكان الميلاد', 'مكان الازدياد', 'مكان الولادة', 'lieu de naissance'],
    required: false,
  },
  {
    key: 'schoolingSystem',
    headers: ['نظام التمدرس', 'صفة التمدرس', 'النظام', 'regime'],
    required: false,
  },
  {
    key: 'isFatherOrphan',
    headers: ['يتيم الأب', 'يتيم الاب', 'يتيم اب'],
    required: false,
  },
  {
    key: 'isMotherOrphan',
    headers: ['يتيم الأم', 'يتيم الام', 'يتيم ام'],
    required: false,
  },
  {
    key: 'isNeedy',
    headers: ['معوز', 'الفئات المعوزة', 'حالة عوز'],
    required: false,
  },
  {
    key: 'hasChronicDisease',
    headers: ['مرض مزمن', 'أمراض مزمنة', 'المرض المزمن'],
    required: false,
  },
  {
    key: 'repeatCount',
    headers: ['عدد سنوات الإعادة', 'عدد مرات الاعادة', 'سنوات الإعادة', 'سنوات الاعادة'],
    required: false,
  },
  {
    key: 'fatherProfession',
    headers: ['مهنة الأب', 'مهنة الاب', 'عمل الأب'],
    required: false,
  },
  {
    key: 'motherProfession',
    headers: ['مهنة الأم', 'مهنة الام', 'عمل الأم'],
    required: false,
  },
  {
    key: 'tutorName',
    headers: ['اسم الولي', 'الولي', 'اسم الولي الكامل', 'الوصي', 'nom du tuteur'],
    required: false,
  },
  {
    key: 'tutorPhone',
    headers: ['هاتف الولي', 'رقم الولي', 'رقم هاتف الولي', 'الهاتف', 'telephone'],
    required: false,
  },
  {
    key: 'tutorEmail',
    headers: ['بريد الولي', 'البريد الإلكتروني للولي', 'ايميل الولي', 'email'],
    required: false,
  },
];

/** Map year numbers to Arabic ordinal words for building Arabic class names. */
const YEAR_NUM_TO_ARABIC: Record<string, string> = {
  '1': 'أولى',
  '2': 'ثانية',
  '3': 'ثالثة',
  '4': 'رابعة',
  '5': 'خامسة',
};

/** Map Arabic year words (after normalizeArabic) to numeric equivalents. */
const YEAR_WORD_MAP: Record<string, string> = Object.fromEntries(
  Object.entries({
    اولى: '1', أولى: '1',
    ثانية: '2', ثانيه: '2',
    ثالثة: '3', ثالثه: '3',
    رابعة: '4', رابعه: '4',
    خامسة: '5', خامسه: '5',
  }).map(([k, v]) => [normalizeArabic(k), v]),
);

function normalizeYearLabel(raw: string): string {
  const s = normalizeArabic(raw.trim());
  if (YEAR_WORD_MAP[s]) return YEAR_WORD_MAP[s]!;
  if (s.includes('خامس')) return '5';
  if (s.includes('رابع')) return '4';
  if (s.includes('ثالث')) return '3';
  if (s.includes('ثان')) return '2';
  if (s.includes('اول')) return '1';
  return s.replace(/[^\d]/g, '') || s;
}

function buildArabicClassName(
  yearNum: string,
  section: string,
  schoolType?: SchoolType,
  stream?: string,
): string {
  const arabicYear = YEAR_NUM_TO_ARABIC[yearNum] ?? yearNum;
  const paddedSection = section.padStart(2, '0');

  if (stream) {
    const normStream = normalizeArabic(stream).replace(/جدع/g, 'جذع');
    return `${arabicYear} ثانوي ${normStream} ${section}`;
  }
  if (schoolType === 'SECONDARY') {
    return `${arabicYear} ثانوي ${paddedSection}`;
  }
  if (schoolType === 'PRIMARY') {
    return `${arabicYear} ابتدائي ${paddedSection}`;
  }
  return `${arabicYear} متوسط ${paddedSection}`;
}

const rawStudentSchema = z.object({
  fullName: z.preprocess((v) => String(v ?? '').trim(), z.string().optional().default('')),
  lastName: z.preprocess((v) => String(v ?? '').trim(), z.string().optional().default('')),
  firstName: z.preprocess((v) => String(v ?? '').trim(), z.string().optional().default('')),
  birthDate: z.preprocess(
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
  classLabel: z.preprocess((v) => String(v ?? '').trim(), z.string().optional().default('')),
  yearLabel: z.preprocess((v) => String(v ?? '').trim(), z.string().optional().default('')),
  stream: z.preprocess((v) => String(v ?? '').trim(), z.string().optional().default('')),
  schoolType: z.preprocess(
    (v) => (v ? String(v).trim().toUpperCase() : undefined),
    z.enum(['PRIMARY', 'MIDDLE', 'SECONDARY']).optional(),
  ),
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
  placeOfBirth: z.preprocess(
    (v) => (v != null && String(v).trim() !== '' ? String(v).trim() : undefined),
    z.string().optional(),
  ),
  schoolingSystem: z.preprocess((v) => {
    if (v === 'EXTERNAL' || v === 'HALF_BOARD' || v === 'BOARDING') return v;
    if (typeof v === 'string') {
      const s = normalizeArabic(v.trim());
      if (s.includes('نصف') || s.toLowerCase().includes('demi') || s.toLowerCase().includes('half')) return 'HALF_BOARD';
      if (s.includes('داخلي') || s.toLowerCase().includes('interne') || s.toLowerCase().includes('board')) return 'BOARDING';
      if (s.includes('خارجي') || s.toLowerCase().includes('externe')) return 'EXTERNAL';
    }
    return undefined;
  }, schoolingSystemSchema.optional()),
  isFatherOrphan: z.preprocess((v) => {
    if (v === true || v === false) return v;
    if (typeof v === 'number') return v === 1;
    if (typeof v === 'string') {
      const s = normalizeArabic(v.trim());
      if (s === 'نعم' || s === '1' || s.toLowerCase() === 'oui' || s.toLowerCase() === 'yes' || s.toLowerCase() === 'x') return true;
      if (s === 'لا' || s === '0' || s.toLowerCase() === 'non' || s.toLowerCase() === 'no') return false;
    }
    return undefined;
  }, z.boolean().optional()),
  isMotherOrphan: z.preprocess((v) => {
    if (v === true || v === false) return v;
    if (typeof v === 'number') return v === 1;
    if (typeof v === 'string') {
      const s = normalizeArabic(v.trim());
      if (s === 'نعم' || s === '1' || s.toLowerCase() === 'oui' || s.toLowerCase() === 'yes' || s.toLowerCase() === 'x') return true;
      if (s === 'لا' || s === '0' || s.toLowerCase() === 'non' || s.toLowerCase() === 'no') return false;
    }
    return undefined;
  }, z.boolean().optional()),
  isNeedy: z.preprocess((v) => {
    if (v === true || v === false) return v;
    if (typeof v === 'number') return v === 1;
    if (typeof v === 'string') {
      const s = normalizeArabic(v.trim());
      if (s === 'نعم' || s === '1' || s.toLowerCase() === 'oui' || s.toLowerCase() === 'yes' || s.toLowerCase() === 'x') return true;
      if (s === 'لا' || s === '0' || s.toLowerCase() === 'non' || s.toLowerCase() === 'no') return false;
    }
    return undefined;
  }, z.boolean().optional()),
  hasChronicDisease: z.preprocess((v) => {
    if (v === true || v === false) return v;
    if (typeof v === 'number') return v === 1;
    if (typeof v === 'string') {
      const s = normalizeArabic(v.trim());
      if (s === 'نعم' || s === '1' || s.toLowerCase() === 'oui' || s.toLowerCase() === 'yes' || s.toLowerCase() === 'x') return true;
      if (s === 'لا' || s === '0' || s.toLowerCase() === 'non' || s.toLowerCase() === 'no') return false;
    }
    return undefined;
  }, z.boolean().optional()),
  repeatCount: z.preprocess((v) => {
    if (typeof v === 'number' && !isNaN(v)) return Math.max(0, Math.floor(v));
    if (typeof v === 'string' && v.trim() !== '') {
      const n = parseInt(v.trim(), 10);
      if (!isNaN(n)) return Math.max(0, n);
    }
    return undefined;
  }, z.number().int().min(0).optional()),
  fatherProfession: z.preprocess(
    (v) => (v != null && String(v).trim() !== '' ? String(v).trim() : undefined),
    z.string().optional(),
  ),
  motherProfession: z.preprocess(
    (v) => (v != null && String(v).trim() !== '' ? String(v).trim() : undefined),
    z.string().optional(),
  ),
  tutorName: z.preprocess(
    (v) => (v != null && String(v).trim() !== '' ? String(v).trim() : undefined),
    z.string().optional(),
  ),
  tutorPhone: z.preprocess(
    (v) => (v != null && String(v).trim() !== '' ? String(v).trim() : undefined),
    z.string().optional(),
  ),
  tutorEmail: z.preprocess(
    (v) => (v != null && String(v).trim() !== '' ? String(v).trim() : undefined),
    z.string().optional(),
  ),
});

export const studentRowSchema = rawStudentSchema.transform((row) => {
  // Combine separate lastName + firstName into fullName
  let fullName = row.fullName;
  if (!fullName && (row.lastName || row.firstName)) {
    fullName = `${row.lastName} ${row.firstName}`.trim();
  }
  if (!fullName) {
    throw new z.ZodError([{ code: 'custom', message: 'MISSING_NAME', path: ['fullName'] }]);
  }

  // Combine yearLabel + (stream) + classLabel into a full Arabic class name when they're separate
  // e.g. yearLabel="أولى" + stream="جدع مشترك آداب" + classLabel="1" → "أولى ثانوي جذع مشترك آداب 1"
  let classLabel = row.classLabel;
  if (row.yearLabel && classLabel) {
    const yearNum = normalizeYearLabel(row.yearLabel);
    if (/^\d+$/.test(classLabel)) {
      classLabel = buildArabicClassName(yearNum, classLabel, row.schoolType, row.stream || undefined);
    }
  }
  if (!classLabel) {
    throw new z.ZodError([{ code: 'custom', message: 'MISSING_CLASS', path: ['classLabel'] }]);
  }

  let firstName = row.firstName || undefined;
  let lastName = row.lastName || undefined;
  if (!firstName && !lastName && fullName) {
    const parts = fullName.split(/\s+/);
    if (parts.length > 1) {
      lastName = parts[0];
      firstName = parts.slice(1).join(' ');
    } else {
      lastName = parts[0];
    }
  }

  return {
    firstName,
    lastName,
    fullName,
    birthDate: row.birthDate,
    sex: row.sex,
    classLabel,
    repeating: row.repeating,
    placeOfBirth: row.placeOfBirth,
    schoolingSystem: row.schoolingSystem,
    isFatherOrphan: row.isFatherOrphan,
    isMotherOrphan: row.isMotherOrphan,
    isNeedy: row.isNeedy,
    hasChronicDisease: row.hasChronicDisease,
    repeatCount: row.repeatCount,
    fatherProfession: row.fatherProfession,
    motherProfession: row.motherProfession,
    tutorName: row.tutorName,
    tutorPhone: row.tutorPhone,
    tutorEmail: row.tutorEmail,
  };
});

export type StudentImportRow = z.infer<typeof studentRowSchema>;

export function extractStudentRowDynamic(
  _row: string[],
  _match: import('./types').HeaderMatch,
  _headerRow: string[],
  options?: unknown,
): { schoolType?: SchoolType } {
  const schoolType = (options as { schoolType?: SchoolType } | undefined)?.schoolType;
  return schoolType ? { schoolType } : {};
}

export const studentImportDef: ImportDefinition<StudentImportRow> = {
  kind: 'STUDENTS',
  columns: studentImportColumns,
  rowSchema: studentRowSchema,
  extractDynamic: extractStudentRowDynamic,
};
