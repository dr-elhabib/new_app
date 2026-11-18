import 'reflect-metadata';
import argon2 from 'argon2';
import { eq } from 'drizzle-orm';
import { loadEnv } from '../config/env';
import { closeDb, createDb } from './client';
import { DEFAULT_SUBJECTS, establishments, holidays, schoolYears, subjects, terms, users } from './schema/index';
import { seedAnalysisRules } from './seeds/analysis-rules';
import { seedCardLookups } from './seeds/card-lookups';
import { seedDiagnosisResources } from './seeds/diagnosis-resources';
import { seedDiagnoses } from './seeds/diagnoses';
import { seedCurriculum } from './seeds/curriculum';
import { seedHelp } from './seeds/help';

/**
 * Minimal seed: one admin and one demo establishment, so a fresh database is
 * usable immediately. Credentials come from the environment, never hard-coded.
 */
async function main() {
  const env = loadEnv();
  const { db } = createDb(env);

  const adminEmail = env.SEED_ADMIN_EMAIL ?? 'admin@oriachad.dz';
  const adminPassword = env.SEED_ADMIN_PASSWORD;
  if (!adminPassword) {
    throw new Error('Set SEED_ADMIN_PASSWORD in .env before seeding (no default password).');
  }

  await seedCardLookups(db);

  const existing = await db.select().from(users).where(eq(users.email, adminEmail)).limit(1);
  if (existing.length > 0) {
    console.log(`Admin ${adminEmail} already exists; lookups seeded.`);
    await closeDb();
    return;
  }

  const [school] = await db
    .insert(establishments)
    .values([
      {
        name: 'ثانوية الأمير عبد القادر',
        schoolType: 'SECONDARY',
        wilaya: 'Oran',
        commune: 'Oran',
      },
      {
        name: 'متوسطة العقيد لطفي',
        schoolType: 'MIDDLE',
        wilaya: 'Oran',
        commune: 'Aïn El Turk',
      },
      {
        name: 'ثانوية الإدريسي',
        schoolType: 'SECONDARY',
        wilaya: 'Alger',
        commune: 'Alger Centre',
      },
      {
        name: 'مدرسة الشهداء',
        schoolType: 'PRIMARY',
        wilaya: 'Alger',
        commune: 'Bab El Oued',
      },
      {
        name: 'ثانوية ابن باديس',
        schoolType: 'SECONDARY',
        wilaya: 'Constantine',
        commune: 'Constantine',
      },
      {
        name: 'متوسطة الفلاح',
        schoolType: 'MIDDLE',
        wilaya: 'Constantine',
        commune: 'El Khroub',
      },
    ])
    .returning();

  await db.insert(users).values([
    {
      fullName: 'مدير المنصة',
      email: adminEmail,
      phone: '0550000000',
      passwordHash: await argon2.hash(adminPassword),
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId: school?.id ?? null,
    },
    {
      fullName: 'مستشار التوجيه (تجريبي)',
      email: 'adviser@oriachad.dz',
      phone: '0551111111',
      passwordHash: await argon2.hash(adminPassword),
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId: school?.id ?? null,
    },
  ]);

  // Development data only: one published year so scoped screens work locally.
  const [year] = await db
    .insert(schoolYears)
    .values({ label: '2026/2027', startsOn: '2026-09-01', endsOn: '2027-07-05', published: true })
    .onConflictDoNothing()
    .returning();
  if (year) {
    await db.insert(terms).values([
      { schoolYearId: year.id, term: 'T1', startsOn: '2026-09-21', endsOn: '2026-12-03' },
      { schoolYearId: year.id, term: 'T2', startsOn: '2026-12-04', endsOn: '2027-03-11' },
      { schoolYearId: year.id, term: 'T3', startsOn: '2027-03-12', endsOn: '2027-06-05' },
    ]);
    await db.insert(holidays).values({
      schoolYearId: year.id,
      label: 'عطلة الشتاء',
      startsOn: '2026-12-18',
      endsOn: '2027-01-03',
    });
  }

  await db.insert(subjects).values(DEFAULT_SUBJECTS).onConflictDoNothing();
  await seedDiagnoses(db);
  await seedDiagnosisResources(db);
  await seedAnalysisRules(db);
  await seedHelp(db);
  await seedCardLookups(db);
  await seedCurriculum(db);

  console.log(`Seeded admin ${adminEmail}, demo establishment and school year 2026/2027.`);
  await closeDb();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
