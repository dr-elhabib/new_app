import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inArray } from 'drizzle-orm';
import type { SchoolType } from '@oriachad/shared';
import type { Database } from '../client';
import { establishments, users } from '../schema/index';

const LEGACY_DEMO_WILAYAS = ['Oran', 'Alger', 'Constantine'];

const BATCH_SIZE = 500;

interface EstablishmentSeedRow {
  name: string;
  schoolType: SchoolType;
  wilaya: string;
  commune: string;
  ministryCode: string | null;
}

function makeKey(row: Pick<EstablishmentSeedRow, 'wilaya' | 'commune' | 'schoolType' | 'name'>): string {
  return `${row.wilaya}|${row.commune}|${row.schoolType}|${row.name}`;
}

/**
 * Seeds Algerian establishments from `data/establishments.data.json`.
 * Idempotent: skips rows already present by `ministryCode` or `(wilaya, commune, schoolType, name)`.
 */
export async function seedEstablishments(db: Database): Promise<number> {
  const dataPath = join(__dirname, 'data', 'establishments.data.json');
  const source = JSON.parse(readFileSync(dataPath, 'utf8')) as EstablishmentSeedRow[];

  const existing = await db
    .select({
      name: establishments.name,
      wilaya: establishments.wilaya,
      commune: establishments.commune,
      schoolType: establishments.schoolType,
      ministryCode: establishments.ministryCode,
    })
    .from(establishments);

  const seenCodes = new Set<string>();
  const seenKeys = new Set<string>();
  for (const row of existing) {
    if (row.ministryCode) seenCodes.add(row.ministryCode);
    seenKeys.add(makeKey({ ...row, schoolType: row.schoolType as SchoolType }));
  }

  const toInsert: EstablishmentSeedRow[] = [];
  for (const row of source) {
    if (row.ministryCode && seenCodes.has(row.ministryCode)) continue;
    const key = makeKey(row);
    if (seenKeys.has(key)) continue;

    if (row.ministryCode) seenCodes.add(row.ministryCode);
    seenKeys.add(key);
    toInsert.push(row);
  }

  for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
    await db.insert(establishments).values(toInsert.slice(i, i + BATCH_SIZE));
  }

  // Remove legacy English demo establishments (Oran, Alger, Constantine) if present.
  const legacyRows = await db
    .select({ id: establishments.id })
    .from(establishments)
    .where(inArray(establishments.wilaya, LEGACY_DEMO_WILAYAS));

  if (legacyRows.length > 0) {
    const legacyIds = legacyRows.map((r) => r.id);
    await db
      .update(users)
      .set({ establishmentId: null })
      .where(inArray(users.establishmentId, legacyIds));
    await db.delete(establishments).where(inArray(establishments.id, legacyIds));
    console.log(`Removed ${legacyIds.length} legacy demo establishments (Oran/Alger/Constantine).`);
  }

  console.log(
    `Seeded ${toInsert.length} new establishments (${existing.length - legacyRows.length + toInsert.length} total).`,
  );
  return toInsert.length;
}
