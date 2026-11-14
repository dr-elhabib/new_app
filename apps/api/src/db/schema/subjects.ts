import { jsonb, pgTable, varchar } from 'drizzle-orm/pg-core';
import type { SchoolType } from '@oriachad/shared';

export const subjects = pgTable('subjects', {
  code: varchar('code', { length: 10 }).primaryKey(),
  nameAr: varchar('name_ar', { length: 100 }).notNull(),
  schoolTypes: jsonb('school_types').$type<SchoolType[]>().notNull().default([]),
});

export const DEFAULT_SUBJECTS: Array<{
  code: string;
  nameAr: string;
  schoolTypes: SchoolType[];
}> = [
  { code: 'MATH', nameAr: 'الرياضيات', schoolTypes: ['PRIMARY', 'MIDDLE', 'SECONDARY'] },
  { code: 'PHY', nameAr: 'العلوم الفيزيائية والتكنولوجيا', schoolTypes: ['MIDDLE', 'SECONDARY'] },
  { code: 'SVT', nameAr: 'علوم الطبيعة والحياة', schoolTypes: ['MIDDLE', 'SECONDARY'] },
  { code: 'AR', nameAr: 'اللغة العربية', schoolTypes: ['PRIMARY', 'MIDDLE', 'SECONDARY'] },
  { code: 'FR', nameAr: 'اللغة الفرنسية', schoolTypes: ['PRIMARY', 'MIDDLE', 'SECONDARY'] },
  { code: 'EN', nameAr: 'اللغة الإنجليزية', schoolTypes: ['MIDDLE', 'SECONDARY'] },
  { code: 'HG', nameAr: 'التاريخ والجغرافيا', schoolTypes: ['PRIMARY', 'MIDDLE', 'SECONDARY'] },
  { code: 'ISL', nameAr: 'التربية الإسلامية', schoolTypes: ['PRIMARY', 'MIDDLE', 'SECONDARY'] },
  { code: 'CIV', nameAr: 'التربية المدنية', schoolTypes: ['PRIMARY', 'MIDDLE'] },
  { code: 'PHIL', nameAr: 'الفلسفة', schoolTypes: ['SECONDARY'] },
  { code: 'TECH', nameAr: 'التكنولوجيا', schoolTypes: ['SECONDARY'] },
  { code: 'ECO', nameAr: 'الاقتصاد والمانجمنت', schoolTypes: ['SECONDARY'] },
  { code: 'GEST', nameAr: 'القانون والمالية', schoolTypes: ['SECONDARY'] },
  { code: 'TAM', nameAr: 'اللغة الأمازيغية', schoolTypes: ['PRIMARY', 'MIDDLE', 'SECONDARY'] },
  { code: 'INFO', nameAr: 'المعلوماتية', schoolTypes: ['MIDDLE', 'SECONDARY'] },
  { code: 'ART', nameAr: 'التربية التشكيلية والموسيقية', schoolTypes: ['PRIMARY', 'MIDDLE', 'SECONDARY'] },
  { code: 'SPORT', nameAr: 'التربية البدنية والرياضية', schoolTypes: ['PRIMARY', 'MIDDLE', 'SECONDARY'] },
];
