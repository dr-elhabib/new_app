import type { Database } from '../client';
import { sql } from 'drizzle-orm';
import {
  audiences,
  generalObjectives,
  humanTools,
  officialTextCategories,
  officialTexts,
  subObjectives,
  tcCategories,
} from '../schema/index';
import {
  OLD_AUDIENCES,
  OLD_GENERAL_OBJECTIVES,
  OLD_HUMAN_TOOLS,
  OLD_OFFICIAL_TEXT_CATEGORIES,
  OLD_OFFICIAL_TEXTS,
  OLD_SUB_OBJECTIVES,
  OLD_TC_CATEGORIES,
} from './data/card-lookups.data';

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

function chunk<T>(items: readonly T[], size = 100): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size) as T[]);
  }
  return chunks;
}

export async function seedCardLookups(db: Database): Promise<void> {
  // 1. tc_categories
  for (const cat of OLD_TC_CATEGORIES) {
    await db
      .insert(tcCategories)
      .values({
        id: cat.id,
        code: cat.code,
        nameAr: cat.nameAr,
        nameEn: cat.nameEn,
      })
      .onConflictDoUpdate({
        target: tcCategories.id,
        set: {
          code: cat.code,
          nameAr: cat.nameAr,
          nameEn: cat.nameEn,
        },
      });
  }

  // 2. audiences
  for (const aud of OLD_AUDIENCES) {
    await db
      .insert(audiences)
      .values({
        id: aud.id,
        nameAr: aud.nameAr,
      })
      .onConflictDoUpdate({
        target: audiences.id,
        set: { nameAr: aud.nameAr },
      });
  }

  // 3. official_text_categories
  for (const otc of OLD_OFFICIAL_TEXT_CATEGORIES) {
    await db
      .insert(officialTextCategories)
      .values({
        id: otc.id,
        nameAr: otc.nameAr,
      })
      .onConflictDoUpdate({
        target: officialTextCategories.id,
        set: { nameAr: otc.nameAr },
      });
  }

  // 4. official_texts
  for (const batch of chunk(OLD_OFFICIAL_TEXTS, 100)) {
    await db
      .insert(officialTexts)
      .values(
        batch.map((ot) => ({
          id: ot.id,
          date: ot.date,
          categoryId: ot.categoryId,
          number: ot.number,
          titleAr: ot.titleAr,
        })),
      )
      .onConflictDoNothing({ target: officialTexts.id });
  }

  // 5. human_tools
  for (const batch of chunk(OLD_HUMAN_TOOLS, 100)) {
    await db
      .insert(humanTools)
      .values(
        batch.map((ht) => ({
          id: ht.id,
          firstName: ht.firstName,
          lastName: ht.lastName,
          address: ht.address,
        })),
      )
      .onConflictDoNothing({ target: humanTools.id });
  }

  // 6. general_objectives
  for (const batch of chunk(OLD_GENERAL_OBJECTIVES, 100)) {
    await db
      .insert(generalObjectives)
      .values(
        batch.map((go) => ({
          id: go.id,
          contentAr: go.contentAr,
        })),
      )
      .onConflictDoNothing({ target: generalObjectives.id });
  }

  // 7. sub_objectives
  for (const batch of chunk(OLD_SUB_OBJECTIVES, 100)) {
    await db
      .insert(subObjectives)
      .values(
        batch.map((so) => ({
          id: so.id,
          objectiveId: so.objectiveId,
          contentAr: so.contentAr,
        })),
      )
      .onConflictDoNothing({ target: subObjectives.id });
  }

  // Reset serial sequences to max(id)
  const tables = [
    'tc_categories',
    'audiences',
    'official_text_categories',
    'official_texts',
    'human_tools',
    'general_objectives',
    'sub_objectives',
  ];
  for (const tbl of tables) {
    await db.execute(
      sql.raw(
        `SELECT setval(pg_get_serial_sequence('${tbl}', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "${tbl}"))`,
      ),
    );
  }
}
