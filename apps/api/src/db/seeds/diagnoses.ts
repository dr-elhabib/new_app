import type { Database } from '../client';
import { sql } from 'drizzle-orm';
import { diagnoses } from '../schema/index';
import { OLD_DIAGNOSES } from './data/diagnosis-resources.data';

export const OFFICIAL_DIAGNOSES = OLD_DIAGNOSES.map((d) => ({
  id: d.id,
  categoryAr: d.categoryAr,
  titleAr: d.titleAr,
  descriptionAr: d.descriptionAr,
  supports: [],
  legalProcedures: [],
  directions: [],
  version: d.version,
}));

function chunk<T>(items: readonly T[], size = 100): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size) as T[]);
  }
  return chunks;
}

export async function seedDiagnoses(db: Database): Promise<void> {
  for (const batch of chunk(OFFICIAL_DIAGNOSES, 50)) {
    await db
      .insert(diagnoses)
      .values(
        batch.map((d) => ({
          id: d.id,
          categoryAr: d.categoryAr,
          titleAr: d.titleAr,
          descriptionAr: d.descriptionAr,
          supports: d.supports,
          legalProcedures: d.legalProcedures,
          directions: d.directions,
          version: d.version,
        })),
      )
      .onConflictDoUpdate({
        target: diagnoses.id,
        set: {
          categoryAr: sql`excluded.category_ar`,
          titleAr: sql`excluded.title_ar`,
          descriptionAr: sql`excluded.description_ar`,
        },
      });
  }

  await db.execute(
    sql.raw(
      `SELECT setval(pg_get_serial_sequence('diagnoses', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "diagnoses"))`,
    ),
  );
}
