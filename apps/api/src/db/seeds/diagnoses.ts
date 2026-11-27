import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { diagnoses, diagnosisCategories } from '../schema/index';
import { OLD_DIAGNOSES } from './data/diagnosis-resources.data';
import { chunk, dedupByKey } from './seed-utils';

const dedupedDiagnoses = dedupByKey(OLD_DIAGNOSES, (d) => d.titleAr);
export const DIAGNOSIS_ID_MAP = dedupedDiagnoses.idMap;

export const OFFICIAL_DIAGNOSES = dedupedDiagnoses.items.map((d) => ({
  id: d.id,
  categoryAr: d.categoryAr,
  titleAr: d.titleAr,
  descriptionAr: d.descriptionAr,
  supports: [],
  version: d.version,
}));

export async function seedDiagnoses(db: Database): Promise<void> {
  // 1. Collect all distinct category names from seed data and existing DB diagnoses
  const existingDiagCategories = await db
    .selectDistinct({ categoryAr: diagnoses.categoryAr })
    .from(diagnoses);

  const allCategoryNames = Array.from(
    new Set([
      ...OFFICIAL_DIAGNOSES.map((d) => d.categoryAr.trim()),
      ...existingDiagCategories.map((r) => r.categoryAr.trim()),
    ].filter(Boolean)),
  );

  // 2. Ensure every category exists in diagnosis_categories
  const existingCategories = await db
    .select({ id: diagnosisCategories.id, nameAr: diagnosisCategories.nameAr })
    .from(diagnosisCategories)
    .where(isNull(diagnosisCategories.archivedAt));

  const categoryIdByName = new Map<string, number>(
    existingCategories.map((c) => [c.nameAr, c.id]),
  );

  const missingCategories = allCategoryNames.filter(
    (name) => !categoryIdByName.has(name),
  );
  if (missingCategories.length > 0) {
    const inserted = await db
      .insert(diagnosisCategories)
      .values(missingCategories.map((nameAr) => ({ nameAr })))
      .returning();
    for (const row of inserted) {
      categoryIdByName.set(row.nameAr, row.id);
    }
  }

  // 3. Upsert official diagnoses with categoryId linked
  for (const batch of chunk(OFFICIAL_DIAGNOSES, 50)) {
    await db
      .insert(diagnoses)
      .values(
        batch.map((d) => ({
          id: d.id,
          categoryId: categoryIdByName.get(d.categoryAr) ?? null,
          categoryAr: d.categoryAr,
          titleAr: d.titleAr,
          descriptionAr: d.descriptionAr,
          supports: d.supports,
          version: d.version,
        })),
      )
      .onConflictDoUpdate({
        target: diagnoses.id,
        set: {
          categoryId: sql`excluded.category_id`,
          categoryAr: sql`excluded.category_ar`,
          titleAr: sql`excluded.title_ar`,
          descriptionAr: sql`excluded.description_ar`,
        },
      });
  }

  // 4. Backfill any existing diagnoses that still have category_id IS NULL
  for (const [nameAr, catId] of categoryIdByName.entries()) {
    await db
      .update(diagnoses)
      .set({ categoryId: catId })
      .where(and(eq(diagnoses.categoryAr, nameAr), isNull(diagnoses.categoryId)));
  }

  await db.execute(
    sql.raw(
      `SELECT setval(pg_get_serial_sequence('diagnoses', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "diagnoses"))`,
    ),
  );
  await db.execute(
    sql.raw(
      `SELECT setval(pg_get_serial_sequence('diagnosis_categories', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "diagnosis_categories"))`,
    ),
  );
}
