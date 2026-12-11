import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, enrollments, grades, holidays, students, terms } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { LEVEL_ID } from './support/db';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Review cards settings, presets & readiness', () => {
  let t: TestApp;
  let agentA: Agent;
  let agentB: Agent;
  let userAId: number;
  let currentYearId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    const establishmentId = await createEstablishment(t.db);
    ({ currentId: currentYearId } = await createCurrentYear(t));
    const userA = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType: 'MIDDLE',
    });
    const userB = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType: 'MIDDLE',
    });
    userAId = userA.user.id;
    agentA = await loginAgent(t, userA.user.email, userA.password);
    agentB = await loginAgent(t, userB.user.email, userB.password);
  });

  it('lazy-creates default settings and isolates advisers', async () => {
    const resA = await agentA.get('/api/review-cards/settings');
    expect(resA.status).toBe(200);
    expect(resA.body).toMatchObject({
      primaryMinMinutes: 90,
      secondary1MinMinutes: 60,
      secondary2MinMinutes: 45,
      minDaysBeforeExam: 15,
      excludedSubjectCodes: ['SPORT', 'ART', 'TAM'],
    });

    const updA = await agentA.put('/api/review-cards/settings').send({
      primaryMinMinutes: 120,
      excludedSubjectCodes: ['SPORT'],
    });
    expect(updA.status).toBe(200);
    expect(updA.body.primaryMinMinutes).toBe(120);

    const resB = await agentB.get('/api/review-cards/settings');
    expect(resB.status).toBe(200);
    expect(resB.body.primaryMinMinutes).toBe(90);
  });

  it('manages availability presets with adviser isolation', async () => {
    const created = await agentA.post('/api/review-cards/presets').send({
      nameAr: 'نموذج المساء',
      isDefault: true,
      slots: [
        { dayOfWeek: 0, startTime: '17:00', endTime: '19:00' },
        { dayOfWeek: 2, startTime: '17:00', endTime: '19:00' },
      ],
    });
    expect(created.status).toBe(201);
    const presetId = created.body.id as number;

    const listA = await agentA.get('/api/review-cards/presets');
    expect(listA.body.length).toBe(1);

    const listB = await agentB.get('/api/review-cards/presets');
    expect(listB.body.length).toBe(0);

    const delByB = await agentB.delete(`/api/review-cards/presets/${presetId}`);
    expect(delByB.status).toBe(404);

    const delByA = await agentA.delete(`/api/review-cards/presets/${presetId}`);
    expect(delByA.status).toBe(200);
  });

  it('readiness handles missing examStartsOn without 500 and subtracts holidays', async () => {
    await t.db
      .update(terms)
      .set({ examStartsOn: null })
      .where(eq(terms.schoolYearId, currentYearId));

    const missing = await agentA.get('/api/review-cards/readiness?targetTerm=T2');
    expect(missing.status).toBe(200);
    expect(missing.body.ready).toBe(false);
    expect(missing.body.missingExamDate).toBe(true);

    // Set T2 examStartsOn 30 days in the future and add a 3-day holiday
    const today = new Date();
    const examDate = new Date(today.getTime() + 30 * 86_400_000).toISOString().slice(0, 10);
    const hStart = new Date(today.getTime() + 5 * 86_400_000).toISOString().slice(0, 10);
    const hEnd = new Date(today.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);

    await t.db
      .insert(terms)
      .values({
        schoolYearId: currentYearId,
        term: 'T2',
        startsOn: today.toISOString().slice(0, 10),
        endsOn: examDate,
        examStartsOn: examDate,
      })
      .onConflictDoUpdate({
        target: [terms.schoolYearId, terms.term],
        set: { examStartsOn: examDate },
      });
    await t.db.insert(holidays).values({
      schoolYearId: currentYearId,
      label: 'عطلة تجريبية',
      startsOn: hStart,
      endsOn: hEnd,
    });

    // Add 1 student with T1 grade
    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: userAId, schoolYearId: currentYearId, code: '4AM1', levelId: LEVEL_ID['4AM']! })
      .returning();
    const [stu] = await t.db
      .insert(students)
      .values({
        adviserId: userAId,
        fullName: 'تلميذ 1',
        normalizedName: 'تلميذ 1',
        birthDate: '2011-04-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();
    await t.db.insert(enrollments).values({ studentId: stu!.id, classId: cls!.id, schoolYearId: currentYearId });
    await t.db.insert(grades).values({
      adviserId: userAId,
      schoolYearId: currentYearId,
      term: 'T1',
      studentId: stu!.id,
      classId: cls!.id,
      subjectCode: 'MATH',
      mark: '10.00',
    });

    const ready = await agentA.get('/api/review-cards/readiness?targetTerm=T2');
    expect(ready.status).toBe(200);
    expect(ready.body.ready).toBe(true);
    expect(ready.body.missingExamDate).toBe(false);
    expect(ready.body.holidayDays).toBe(3);
    expect(ready.body.studentsWithGradesCount).toBe(1);
  });
});
