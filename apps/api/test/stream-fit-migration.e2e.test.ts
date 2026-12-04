import { readFileSync } from 'node:fs';
import path from 'node:path';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { referenceCards, referenceCardSteps } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';

/** Migration 0070: OPEN_ANALYSIS steps that targeted STREAM_DISTRIBUTION now open STREAM_FIT. */
describe('migration 0070 (STREAM_DISTRIBUTION → STREAM_FIT)', () => {
  let t: TestApp;
  const statements = readFileSync(
    path.join(__dirname, '../src/db/migrations/0070_stream_fit_merges_distribution.sql'),
    'utf8',
  ).split('--> statement-breakpoint');

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
  });

  it('retargets the step and keeps its term, leaving other steps alone', async () => {
    const [card] = await t.db
      .insert(referenceCards)
      .values({ code: 'TCO002', titleAr: 'توزيع التلاميذ على الشعب', audience: 'ALL' })
      .returning();
    const step = (position: number, kind: string, target: string) => ({
      referenceCardId: card!.id,
      position,
      titleAr: `خطوة ${position}`,
      kind,
      target,
    });
    await t.db.insert(referenceCardSteps).values([
      step(1, 'OPEN_ANALYSIS', 'STREAM_DISTRIBUTION?term=T2'),
      step(2, 'OPEN_ANALYSIS', 'STREAM_DISTRIBUTION'),
      step(3, 'OPEN_ANALYSIS', 'TERM_ANALYSIS?term=T1'),
      step(4, 'SCREEN_LINK', 'STREAM_DISTRIBUTION'),
    ]);

    for (const statement of statements) await t.db.execute(sql.raw(statement));

    const rows = await t.db
      .select({ position: referenceCardSteps.position, target: referenceCardSteps.target })
      .from(referenceCardSteps)
      .where(eq(referenceCardSteps.referenceCardId, card!.id))
      .orderBy(referenceCardSteps.position);
    expect(rows.map((r) => r.target)).toEqual([
      'STREAM_FIT?term=T2',
      'STREAM_FIT',
      'TERM_ANALYSIS?term=T1',
      'STREAM_DISTRIBUTION',
    ]);
  });
});
