import type { Database } from '../client';
import { audiences, officialTextCategories, tcCategories } from '../schema/index';

export const DEFAULT_TC_CATEGORIES = [
  { code: 'ORIENTATION', nameAr: 'التوجيه', nameEn: 'Orientation' },
  { code: 'INFORMATION', nameAr: 'الإعلام', nameEn: 'Information' },
  { code: 'FOLLOW_UP', nameAr: 'المتابعة', nameEn: 'Follow-up' },
  { code: 'EVALUATION', nameAr: 'التقييم', nameEn: 'Evaluation' },
  { code: 'PEDAGOGY', nameAr: 'البيداغوجيا', nameEn: 'Pedagogy' },
];

export const DEFAULT_AUDIENCES = [
  { nameAr: 'التلاميذ' },
  { nameAr: 'الأولياء' },
  { nameAr: 'الأساتذة' },
  { nameAr: 'الإدارة التربوية' },
  { nameAr: 'مستشارو التوجيه' },
];

export const DEFAULT_OFFICIAL_TEXT_CATEGORIES = [
  { nameAr: 'مناشير وزارية' },
  { nameAr: 'قرارات ومراسيم' },
  { nameAr: 'تعليمات وتوجيهات' },
];

export async function seedCardLookups(db: Database): Promise<void> {
  // Insert categories with unique code conflict handling
  await db.insert(tcCategories).values(DEFAULT_TC_CATEGORIES).onConflictDoNothing();

  // Insert default audiences if empty
  const existingAudiences = await db.select({ id: audiences.id }).from(audiences).limit(1);
  if (existingAudiences.length === 0) {
    await db.insert(audiences).values(DEFAULT_AUDIENCES);
  }

  // Insert default official text categories if empty
  const existingOffCats = await db
    .select({ id: officialTextCategories.id })
    .from(officialTextCategories)
    .limit(1);
  if (existingOffCats.length === 0) {
    await db.insert(officialTextCategories).values(DEFAULT_OFFICIAL_TEXT_CATEGORIES);
  }
}
