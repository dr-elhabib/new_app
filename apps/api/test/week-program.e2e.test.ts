import { weekDates } from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, holidays, schoolYears } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID } from './support/db';

const WEEK = 3;

describe('Week program (2.17)', () => {
  let t: TestApp;
  let establishmentId: number;
  let yearId: number;
  let dates: string[];

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    yearId = (await createCurrentYear(t)).currentId;
    const [year] = await t.db.select().from(schoolYears).where(eq(schoolYears.id, yearId));
    dates = weekDates(WEEK, year!.startsOn);
  });

  async function adviser(): Promise<{ agent: Agent; id: number }> {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType: 'SECONDARY',
    });
    return { agent: await loginAgent(t, user.email, password), id: user.id };
  }

  async function itemThisWeek(agent: Agent, titleAr: string, classIds: number[] = []) {
    const res = await agent
      .post('/api/program/year/items')
      .send({ titleAr, plannedStart: dates[0], plannedEnd: dates[4], classIds });
    expect(res.status).toBe(201);
    return res.body.id as number;
  }

  it('auto-fill places tasks and skips holidays', async () => {
    const { agent, id } = await adviser();
    // Sunday is a holiday; class 1AS1 has breaks on Sunday p3 and Monday p5.
    await t.db.insert(holidays).values({ schoolYearId: yearId, label: 'عطلة', startsOn: dates[0]!, endsOn: dates[0]! });
    const [cls] = await t.db
      .insert(classes)
      .values({
        adviserId: id,
        schoolYearId: yearId,
        code: '1AS1',
        levelId: LEVEL_ID['1AS']!,
        breakSlots: [
          { day: 0, period: 3 },
          { day: 1, period: 5 },
        ],
      })
      .returning();
    const withClass = await itemThisWeek(agent, 'حصة إعلامية', [cls!.id]);
    const plain = await itemThisWeek(agent, 'اجتماع');

    const res = await agent.post(`/api/program/week/${WEEK}/auto-fill`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ placed: 2, unplaced: [] });

    const week = await agent.get(`/api/program/week/${WEEK}`);
    expect(week.body.dates).toEqual(dates);
    expect(week.body.holidayDays).toEqual([true, false, false, false, false]);
    const slots = week.body.slots.map((s: { day: number; period: number; programItemId: number }) => [
      s.day,
      s.period,
      s.programItemId,
    ]);
    expect(slots).toEqual(
      expect.arrayContaining([
        [1, 5, withClass],
        [1, 1, plain],
      ]),
    );
  });

  it('auto-fill keeps manual slots', async () => {
    const { agent } = await adviser();
    const manual = await agent
      .put(`/api/program/week/${WEEK}/slots/0/1`)
      .send({ titleAr: 'لقاء مع المدير', note: 'مكتب المدير' });
    expect(manual.status).toBe(200);
    const plain = await itemThisWeek(agent, 'اجتماع');

    await agent.post(`/api/program/week/${WEEK}/auto-fill`);
    const again = await agent.post(`/api/program/week/${WEEK}/auto-fill`);
    expect(again.body.placed).toBe(0);

    const week = await agent.get(`/api/program/week/${WEEK}`);
    const byKey = new Map(
      week.body.slots.map((s: { day: number; period: number }) => [`${s.day}:${s.period}`, s]),
    );
    expect(byKey.get('0:1')).toMatchObject({ titleAr: 'لقاء مع المدير', isCustom: true });
    expect(byKey.get('0:2')).toMatchObject({ programItemId: plain, isCustom: false });

    // Move the item, then delete the custom slot.
    const moved = await agent.put(`/api/program/week/${WEEK}/slots/2/4`).send({ moveFrom: { day: 0, period: 2 } });
    expect(moved.status).toBe(200);
    expect((await agent.delete(`/api/program/week/${WEEK}/slots/0/1`)).status).toBe(204);
    const after = (await agent.get(`/api/program/week/${WEEK}`)).body.slots;
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ day: 2, period: 4, programItemId: plain });
  });

  it('ics download has text/calendar content type', async () => {
    const { agent } = await adviser();
    await agent.put(`/api/program/week/${WEEK}/slots/1/2`).send({ titleAr: 'حصة، إعلامية' });
    const res = await agent.get(`/api/program/week/${WEEK}/ics`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/calendar; charset=utf-8');
    expect(res.headers['content-disposition']).toContain(`week-${WEEK}.ics`);
    expect(res.text).toContain(`DTSTART;TZID=Africa/Algiers:${dates[1]!.replace(/-/g, '')}T090000`);
  });

  it("owner isolation: another adviser's slots stay invisible", async () => {
    const a = await adviser();
    const b = await adviser();
    await a.agent.put(`/api/program/week/${WEEK}/slots/0/1`).send({ titleAr: 'خاص' });
    expect((await b.agent.get(`/api/program/week/${WEEK}`)).body.slots).toEqual([]);
    expect((await b.agent.delete(`/api/program/week/${WEEK}/slots/0/1`)).status).toBe(404);
    expect((await a.agent.get(`/api/program/week/${WEEK}`)).body.slots).toHaveLength(1);
  });

  it('copy-previous copies slots, skips occupied cells and holidays, and includes programItemStatus', async () => {
    const { agent } = await adviser();
    const taskId = await itemThisWeek(agent, 'مهمة منجزة');
    await agent.put(`/api/program/week/${WEEK}/slots/0/1`).send({ programItemId: taskId });
    await agent.put(`/api/program/week/${WEEK}/slots/1/2`).send({ titleAr: 'اجتماع أسبوعي' });

    const [year] = await t.db.select().from(schoolYears).where(eq(schoolYears.id, yearId));
    const nextDates = weekDates(WEEK + 1, year!.startsOn);
    // Mark Sunday of WEEK+1 as a holiday and occupy Monday period 2 in WEEK+1.
    await t.db.insert(holidays).values({
      schoolYearId: yearId,
      label: 'عطلة',
      startsOn: nextDates[0]!,
      endsOn: nextDates[0]!,
    });
    await agent.put(`/api/program/week/${WEEK + 1}/slots/1/2`).send({ titleAr: 'محجوز' });

    // Week 1 cannot copy from week 0.
    expect((await agent.post('/api/program/week/1/copy-previous')).status).toBe(400);

    const copied = await agent.post(`/api/program/week/${WEEK + 1}/copy-previous`);
    expect(copied.status).toBe(200);
    expect(copied.body).toEqual({ copied: 0, skipped: 2 });

    // Clear Monday p2 and add Tuesday p3 in WEEK, then copy again.
    await agent.put(`/api/program/week/${WEEK}/slots/2/3`).send({ programItemId: taskId });
    const copied2 = await agent.post(`/api/program/week/${WEEK + 1}/copy-previous`);
    expect(copied2.status).toBe(200);
    expect(copied2.body).toEqual({ copied: 1, skipped: 2 });

    const nextWeek = await agent.get(`/api/program/week/${WEEK + 1}`);
    const slot23 = nextWeek.body.slots.find(
      (s: { day: number; period: number }) => s.day === 2 && s.period === 3,
    );
    expect(slot23).toMatchObject({ programItemId: taskId, programItemStatus: 'PLANNED' });
  });
});
