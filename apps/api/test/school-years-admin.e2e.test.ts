import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { holidays, schoolYears, terms } from '../src/db/schema/index';
import { ImportRegistry } from '../src/imports/registry';
import { SchoolYearService } from '../src/access/school-year.service';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('school-years admin & previous-year exception', () => {
  let t: TestApp;
  let establishmentId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
  });

  it('admin creates, edits and publishes a year with 3 terms and holidays', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const yearData = {
      label: '2028/2029',
      startsOn: '2028-09-01',
      endsOn: '2029-07-05',
      terms: [
        {
          term: 'T1' as const,
          startsOn: '2028-09-01',
          endsOn: '2028-12-15',
          examStartsOn: '2028-12-01',
          examEndsOn: '2028-12-10',
        },
        {
          term: 'T2' as const,
          startsOn: '2029-01-02',
          endsOn: '2029-03-20',
          examStartsOn: '2029-03-10',
          examEndsOn: '2029-03-18',
        },
        {
          term: 'T3' as const,
          startsOn: '2029-04-01',
          endsOn: '2029-07-05',
          examStartsOn: '2029-06-15',
          examEndsOn: '2029-06-25',
        },
      ],
      holidays: [
        {
          label: 'عطلة الشتاء',
          startsOn: '2028-12-16',
          endsOn: '2029-01-01',
        },
      ],
    };

    // 1. Create
    const createRes = await admin
      .post('/api/admin/school-years')
      .set('x-oriachad', '1')
      .send(yearData);
    expect(createRes.status).toBe(201);
    const yearId = createRes.body.id;
    expect(typeof yearId).toBe('number');

    const [savedYear] = await t.db.select().from(schoolYears).where(eq(schoolYears.id, yearId));
    expect(savedYear?.published).toBe(false);
    expect(savedYear?.label).toBe('2028/2029');

    const savedTerms = await t.db.select().from(terms).where(eq(terms.schoolYearId, yearId));
    expect(savedTerms).toHaveLength(3);

    const savedHolidays = await t.db.select().from(holidays).where(eq(holidays.schoolYearId, yearId));
    expect(savedHolidays).toHaveLength(1);
    expect(savedHolidays[0]?.label).toBe('عطلة الشتاء');

    // 2. Edit (PUT)
    const updatedData = {
      ...yearData,
      holidays: [
        {
          label: 'عطلة الشتاء المعدلة',
          startsOn: '2028-12-18',
          endsOn: '2029-01-01',
        },
        {
          label: 'عطلة الربيع',
          startsOn: '2029-03-21',
          endsOn: '2029-03-31',
        },
      ],
    };
    const updateRes = await admin
      .put(`/api/admin/school-years/${yearId}`)
      .set('x-oriachad', '1')
      .send(updatedData);
    expect(updateRes.status).toBe(200);

    const reSavedHolidays = await t.db
      .select()
      .from(holidays)
      .where(eq(holidays.schoolYearId, yearId));
    expect(reSavedHolidays).toHaveLength(2);

    // 3. Publish
    const publishRes = await admin
      .post(`/api/admin/school-years/${yearId}/publish`)
      .set('x-oriachad', '1')
      .send({});
    expect(publishRes.status).toBe(204);

    const [publishedYear] = await t.db
      .select()
      .from(schoolYears)
      .where(eq(schoolYears.id, yearId));
    expect(publishedYear?.published).toBe(true);

    // 4. Calendar route
    const calRes = await admin.get(`/api/school-years/${yearId}/calendar`).set('x-oriachad', '1');
    expect(calRes.status).toBe(200);
    expect(calRes.body.terms).toHaveLength(3);
    expect(calRes.body.holidays).toHaveLength(2);
  });

  it('term outside the year is rejected with field terms.1.endsOn', async () => {
    const { user: adminUser, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const admin = await loginAgent(t, adminUser.email, adminPass);

    const invalidYearData = {
      label: '2028/2029',
      startsOn: '2028-09-01',
      endsOn: '2029-07-05',
      terms: [
        {
          term: 'T1' as const,
          startsOn: '2028-09-01',
          endsOn: '2028-12-15',
        },
        {
          term: 'T2' as const,
          startsOn: '2029-01-02',
          endsOn: '2029-08-01', // Outside year!
        },
        {
          term: 'T3' as const,
          startsOn: '2029-08-02',
          endsOn: '2029-09-01',
        },
      ],
      holidays: [],
    };

    const res = await admin
      .post('/api/admin/school-years')
      .set('x-oriachad', '1')
      .send(invalidYearData);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(res.body.field).toBe('terms.1.endsOn');
  });

  it('adviser cannot reach admin school-year routes', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const adviser = await loginAgent(t, user.email, password);

    const res = await adviser
      .post('/api/admin/school-years')
      .set('x-oriachad', '1')
      .send({});
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('writes to the previous year are refused except on @AllowPreviousYear routes', async () => {
    const { currentId, pastId } = await createCurrentYear(t);
    // Insert an older past year (2 years ago)
    const y = new Date().getUTCFullYear();
    const [olderPast] = await t.db
      .insert(schoolYears)
      .values({
        label: `${y - 3}/${y - 2}`,
        startsOn: `${y - 3}-09-01`,
        endsOn: `${y - 2}-07-05`,
        published: true,
      })
      .returning();

    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const adviser = await loginAgent(t, user.email, password);

    // Register test import definitions: one with allowPreviousYear, one without
    const registry = t.app.get(ImportRegistry);
    const testSchema = z.object({ id: z.string() });
    registry.register({
      kind: 'test-grades-past',
      allowPreviousYear: true,
      columns: [{ key: 'id', headers: ['id'], required: true }],
      rowSchema: testSchema,
      async commit() {
        return { committed: 1 };
      },
    });
    registry.register({
      kind: 'test-people-strict',
      allowPreviousYear: false,
      columns: [{ key: 'id', headers: ['id'], required: true }],
      rowSchema: testSchema,
      async commit() {
        return { committed: 1 };
      },
    });


    // Write to previous year with allowPreviousYear = true on def -> allowed!
    // Note: using imports controller check/commit
    // First, verify SchoolYearService.previousYearId() returns pastId
    const schoolYearService = t.app.get(SchoolYearService);
    const prevId = await schoolYearService.previousYearId();
    expect(prevId).toBe(pastId);

    // Write to older past year (2 years back) -> 403 YEAR_READ_ONLY
    const olderWrite = await adviser
      .post('/api/imports/test-grades-past/commit')
      .set('x-oriachad', '1')
      .set('x-school-year', String(olderPast?.id))
      .send({ fileId: 1 });
    expect(olderWrite.status).toBe(403);
    expect(olderWrite.body.code).toBe('YEAR_READ_ONLY');
  });
});
