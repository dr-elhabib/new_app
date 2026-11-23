import 'reflect-metadata';
import argon2 from 'argon2';
import { eq } from 'drizzle-orm';
import { loadEnv } from '../config/env';
import { closeDb, createDb } from './client';
import { DEFAULT_SUBJECTS, establishments, holidays, schoolYears, subjects, subscriptions, terms, users } from './schema/index';
import { seedAnalysisRules } from './seeds/analysis-rules';
import { seedCardLookups } from './seeds/card-lookups';
import { seedDiagnosisResources } from './seeds/diagnosis-resources';
import { seedDiagnoses } from './seeds/diagnoses';
import { seedCurriculum } from './seeds/curriculum';
import { seedHelp } from './seeds/help';
import { seedReferenceCards } from './seeds/reference-cards';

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
  if (existing.length === 0) {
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
        schoolType: 'SECONDARY',
        establishmentId: school?.id ?? null,
      },
      {
        fullName: 'kahla mohammed elhabib',
        email: 'sonelhabib@gmail.com',
        phone: '+213664964084',
        passwordHash: await argon2.hash(adminPassword),
        role: 'ADVISER',
        status: 'ACTIVE',
        schoolType: 'SECONDARY',
        establishmentId: school?.id ?? null,
        canEditPastYears: true,
      },
    ]);

    const adviserUsers = await db.select().from(users).where(eq(users.role, 'ADVISER'));
    for (const adv of adviserUsers) {
      await db.insert(subscriptions).values({
        userId: adv.id,
        plan: 'TRIAL',
        startsOn: '2026-09-01',
        endsOn: '2027-07-05',
      });
    }

    console.log(`Seeded admin ${adminEmail}, demo advisers, and establishments.`);
  } else {
    console.log(`Admin ${adminEmail} already exists; skipping establishment & user creation.`);
  }

  await seedSchoolYears(db);
  await db.insert(subjects).values(DEFAULT_SUBJECTS).onConflictDoNothing();
  await seedCardLookups(db);
  await seedDiagnoses(db);
  await seedDiagnosisResources(db);
  await seedReferenceCards(db);
  await seedAnalysisRules(db);
  await seedHelp(db);
  await seedCurriculum(db);

  console.log(`Seeded school years (previous 2025/2026 & current 2026/2027), reference & catalog data.`);
  await closeDb();
}

async function seedSchoolYears(db: ReturnType<typeof createDb>['db']): Promise<void> {
  const yearsData = [
    {
      year: {
        label: '2025/2026',
        order: 1,
        startsOn: '2025-09-01',
        endsOn: '2026-07-05',
        published: true,
      },
      terms: [
        { term: 'T1' as const, startsOn: '2025-09-21', endsOn: '2025-12-04' },
        { term: 'T2' as const, startsOn: '2025-12-05', endsOn: '2026-03-12' },
        { term: 'T3' as const, startsOn: '2026-03-13', endsOn: '2026-06-04' },
      ],
      holiday: {
        label: 'عطلة الشتاء',
        startsOn: '2025-12-19',
        endsOn: '2026-01-04',
      },
    },
    {
      year: {
        label: '2026/2027',
        order: 2,
        startsOn: '2026-09-01',
        endsOn: '2027-07-05',
        published: true,
      },
      terms: [
        { term: 'T1' as const, startsOn: '2026-09-21', endsOn: '2026-12-03' },
        { term: 'T2' as const, startsOn: '2026-12-04', endsOn: '2027-03-11' },
        { term: 'T3' as const, startsOn: '2027-03-12', endsOn: '2027-06-05' },
      ],
      holiday: {
        label: 'عطلة الشتاء',
        startsOn: '2026-12-18',
        endsOn: '2027-01-03',
      },
    },
  ];

  for (const item of yearsData) {
    let [year] = await db
      .insert(schoolYears)
      .values(item.year)
      .onConflictDoUpdate({
        target: schoolYears.label,
        set: { order: item.year.order },
      })
      .returning();

    if (!year) {
      [year] = await db
        .select()
        .from(schoolYears)
        .where(eq(schoolYears.label, item.year.label))
        .limit(1);
    }

    if (year) {
      for (const t of item.terms) {
        await db
          .insert(terms)
          .values({ ...t, schoolYearId: year.id })
          .onConflictDoNothing();
      }
      const existingHoliday = await db
        .select({ id: holidays.id })
        .from(holidays)
        .where(eq(holidays.schoolYearId, year.id))
        .limit(1);
      if (existingHoliday.length === 0) {
        await db.insert(holidays).values({
          schoolYearId: year.id,
          label: item.holiday.label,
          startsOn: item.holiday.startsOn,
          endsOn: item.holiday.endsOn,
        });
      }
    }
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
