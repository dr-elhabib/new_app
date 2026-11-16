import type { Database } from '../client';
import {
  audiences,
  generalObjectives,
  officialTextCategories,
  subObjectives,
  tcCategories,
} from '../schema/index';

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

  // Insert default general objectives with sample sub-objectives if empty
  const existingObjs = await db.select({ id: generalObjectives.id }).from(generalObjectives).limit(1);
  if (existingObjs.length === 0) {
    const [obj1] = await db
      .insert(generalObjectives)
      .values({ contentAr: 'مساعدة التلميذ على التكيف النفسي والتربوي بالمؤسسة' })
      .returning();
    if (obj1) {
      await db.insert(subObjectives).values([
        { objectiveId: obj1.id, contentAr: 'التعرف على مرافق المؤسسة ونظامها الداخلي' },
        { objectiveId: obj1.id, contentAr: 'تحديد الصعوبات التكيفية ومعالجتها مبكراً' },
      ]);
    }

    const [obj2] = await db
      .insert(generalObjectives)
      .values({ contentAr: 'بناء وتطوير المشروع الشخصي للتلميذ' })
      .returning();
    if (obj2) {
      await db.insert(subObjectives).values([
        { objectiveId: obj2.id, contentAr: 'استكشاف الميول والاهتمامات المهنية' },
        { objectiveId: obj2.id, contentAr: 'التعرف على مسارات التوجيه والشعب المتاحة' },
      ]);
    }

    const [obj3] = await db
      .insert(generalObjectives)
      .values({ contentAr: 'المتابعة النفسية والتربوية للتلاميذ المتعثرين' })
      .returning();
    if (obj3) {
      await db.insert(subObjectives).values([
        { objectiveId: obj3.id, contentAr: 'تشخيص أسباب التأخر الدراسي' },
        { objectiveId: obj3.id, contentAr: 'تقديم الدعم النفسي والإرشادي المناسب' },
      ]);
    }
  }
}
