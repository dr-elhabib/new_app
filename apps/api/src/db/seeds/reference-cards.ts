import type { Database } from '../client';
import { type TimeType } from '@oriachad/shared';
import { and, eq, sql } from 'drizzle-orm';
import {
  referenceCardAudiences,
  referenceCardHumanTools,
  referenceCardObjectives,
  referenceCardOfficialTexts,
  referenceCards,
  referenceCardSteps,
  schoolYears,
  technicalCardAudiences,
  technicalCardHumanTools,
  technicalCardObjectives,
  technicalCardOfficialTexts,
  technicalCards,
  technicalCardSteps,
  users,
} from '../schema/index';
import {
  OLD_REFERENCE_CARD_AUDIENCES,
  OLD_REFERENCE_CARD_HUMAN_TOOLS,
  OLD_REFERENCE_CARD_OBJECTIVES,
  OLD_REFERENCE_CARD_OFFICIAL_TEXTS,
  OLD_REFERENCE_CARD_STEPS,
  OLD_REFERENCE_CARDS,
} from './data/reference-cards.data';

function chunk<T>(items: readonly T[], size = 100): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size) as T[]);
  }
  return chunks;
}

export async function seedReferenceCards(db: Database): Promise<void> {
  // 1. reference_cards
  for (const batch of chunk(OLD_REFERENCE_CARDS, 50)) {
    await db
      .insert(referenceCards)
      .values(
        batch.map((c) => ({
          id: c.id,
          code: c.code,
          titleAr: c.titleAr,
          category: c.category,
          categoryId: c.categoryId,
          audience: c.audience as 'PRIMARY' | 'MIDDLE' | 'SECONDARY' | 'ALL',
          timeType: c.timeType as TimeType,
          isPermanent: c.isPermanent,
          materielToots: c.materielToots,
          feedback: c.feedback,
          image: c.image,
          runMonth: c.runMonth,
          runWeek: c.runWeek,
          version: c.version,
          publishedVersion: c.publishedVersion,
          changelog: c.changelog as unknown as typeof referenceCards.$inferInsert.changelog,
        })),
      )
      .onConflictDoUpdate({
        target: referenceCards.id,
        set: {
          code: sql`excluded.code`,
          titleAr: sql`excluded.title_ar`,
          category: sql`excluded.category`,
          categoryId: sql`excluded.category_id`,
          audience: sql`excluded.audience`,
          timeType: sql`excluded.time_type`,
          isPermanent: sql`excluded.is_permanent`,
          materielToots: sql`excluded.materiel_toots`,
          feedback: sql`excluded.feedback`,
          image: sql`excluded.image`,
          runMonth: sql`excluded.run_month`,
          runWeek: sql`excluded.run_week`,
          version: sql`excluded.version`,
          publishedVersion: sql`excluded.published_version`,
        },
      });
  }

  // 2. reference_card_steps
  for (const step of OLD_REFERENCE_CARD_STEPS) {
    await db
      .insert(referenceCardSteps)
      .values({
        referenceCardId: step.referenceCardId,
        position: step.position,
        titleAr: step.titleAr,
        kind: step.kind,
        target: step.target,
        dependsOnPositions: step.dependsOnPositions as unknown as number[],
      })
      .onConflictDoNothing();
  }

  // 3. Joins
  for (const batch of chunk(OLD_REFERENCE_CARD_AUDIENCES, 100)) {
    await db
      .insert(referenceCardAudiences)
      .values(
        batch.map((j) => ({
          referenceCardId: j.referenceCardId,
          audienceId: j.audienceId,
        })),
      )
      .onConflictDoNothing();
  }

  for (const batch of chunk(OLD_REFERENCE_CARD_OBJECTIVES, 100)) {
    await db
      .insert(referenceCardObjectives)
      .values(
        batch.map((j) => ({
          referenceCardId: j.referenceCardId,
          objectiveId: j.objectiveId,
        })),
      )
      .onConflictDoNothing();
  }

  for (const batch of chunk(OLD_REFERENCE_CARD_HUMAN_TOOLS, 100)) {
    await db
      .insert(referenceCardHumanTools)
      .values(
        batch.map((j) => ({
          referenceCardId: j.referenceCardId,
          humanToolId: j.humanToolId,
        })),
      )
      .onConflictDoNothing();
  }

  for (const batch of chunk(OLD_REFERENCE_CARD_OFFICIAL_TEXTS, 100)) {
    await db
      .insert(referenceCardOfficialTexts)
      .values(
        batch.map((j) => ({
          referenceCardId: j.referenceCardId,
          officialTextId: j.officialTextId,
        })),
      )
      .onConflictDoNothing();
  }

  // Reset sequences
  await db.execute(
    sql.raw(
      `SELECT setval(pg_get_serial_sequence('reference_cards', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "reference_cards"))`,
    ),
  );
  await db.execute(
    sql.raw(
      `SELECT setval(pg_get_serial_sequence('reference_card_steps', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "reference_card_steps"))`,
    ),
  );

  // 4. Distribute to active advisers for current school year
  await distributeToActiveAdvisers(db);
}

async function distributeToActiveAdvisers(db: Database): Promise<void> {
  const currentYear = await db
    .select()
    .from(schoolYears)
    .where(eq(schoolYears.published, true))
    .orderBy(sql`${schoolYears.order} desc`)
    .limit(1);

  const yearId = currentYear[0]?.id;
  if (!yearId) return;

  const advisers = await db
    .select({ id: users.id, schoolType: users.schoolType })
    .from(users)
    .where(and(eq(users.role, 'ADVISER'), eq(users.status, 'ACTIVE')));

  if (advisers.length === 0) return;

  const refCards = await db.select().from(referenceCards);

  for (const adviser of advisers) {
    for (const card of refCards) {
      // Check audience match
      if (card.audience !== 'ALL' && adviser.schoolType && card.audience !== adviser.schoolType) {
        continue;
      }

      // Check if already copied
      const existing = await db
        .select({ id: technicalCards.id })
        .from(technicalCards)
        .where(
          and(
            eq(technicalCards.adviserId, adviser.id),
            eq(technicalCards.schoolYearId, yearId),
            eq(technicalCards.sourceCardId, card.id),
          ),
        )
        .limit(1);

      if (existing.length > 0) continue;

      const [copy] = await db
        .insert(technicalCards)
        .values({
          adviserId: adviser.id,
          schoolYearId: yearId,
          sourceCardId: card.id,
          sourceVersion: card.version,
          isModified: false,
          origin: 'REFERENCE',
          titleAr: card.titleAr,
          category: card.category,
          categoryId: card.categoryId,
          timeType: card.timeType,
          isPermanent: card.isPermanent,
          materielToots: card.materielToots,
          feedback: card.feedback,
          image: card.image,
          runMonth: card.runMonth,
          runWeek: card.runWeek,
        })
        .returning();

      if (!copy) continue;

      // Copy steps
      const steps = await db
        .select()
        .from(referenceCardSteps)
        .where(eq(referenceCardSteps.referenceCardId, card.id));

      for (const step of steps) {
        await db.insert(technicalCardSteps).values({
          technicalCardId: copy.id,
          position: step.position,
          titleAr: step.titleAr,
          kind: step.kind,
          target: step.target,
          dependsOnPositions: step.dependsOnPositions,
          origin: 'REFERENCE',
        });
      }

      // Copy joins
      const [auds, objs, hts, ots] = await Promise.all([
        db
          .select()
          .from(referenceCardAudiences)
          .where(eq(referenceCardAudiences.referenceCardId, card.id)),
        db
          .select()
          .from(referenceCardObjectives)
          .where(eq(referenceCardObjectives.referenceCardId, card.id)),
        db
          .select()
          .from(referenceCardHumanTools)
          .where(eq(referenceCardHumanTools.referenceCardId, card.id)),
        db
          .select()
          .from(referenceCardOfficialTexts)
          .where(eq(referenceCardOfficialTexts.referenceCardId, card.id)),
      ]);

      if (auds.length > 0) {
        await db.insert(technicalCardAudiences).values(
          auds.map((a) => ({
            technicalCardId: copy.id,
            audienceId: a.audienceId,
          })),
        );
      }
      if (objs.length > 0) {
        await db.insert(technicalCardObjectives).values(
          objs.map((o) => ({
            technicalCardId: copy.id,
            objectiveId: o.objectiveId,
          })),
        );
      }
      if (hts.length > 0) {
        await db.insert(technicalCardHumanTools).values(
          hts.map((h) => ({
            technicalCardId: copy.id,
            humanToolId: h.humanToolId,
          })),
        );
      }
      if (ots.length > 0) {
        await db.insert(technicalCardOfficialTexts).values(
          ots.map((o) => ({
            technicalCardId: copy.id,
            officialTextId: o.officialTextId,
          })),
        );
      }
    }
  }

  await db.execute(
    sql.raw(
      `SELECT setval(pg_get_serial_sequence('technical_cards', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "technical_cards"))`,
    ),
  );
  await db.execute(
    sql.raw(
      `SELECT setval(pg_get_serial_sequence('technical_card_steps', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "technical_card_steps"))`,
    ),
  );
}
