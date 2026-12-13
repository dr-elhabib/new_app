import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  classes,
  enrollments,
  grades,
  students,
  termAverages,
  terms,
} from '../src/db/schema/index';
import { seedCurriculum } from '../src/db/seeds/curriculum';
import { createTestApp, type TestApp } from './support/app';
import { LEVEL_ID } from './support/db';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Review cards generation, batch, slots & impact', () => {
  let t: TestApp;
  let agentA: Agent;
  let agentB: Agent;
  let userAId: number;
  let currentYearId: number;
  let classId: number;
  let studentIds: number[];

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    await seedCurriculum(t.db);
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

    const today = new Date();
    const examDate = new Date(today.getTime() + 25 * 86_400_000).toISOString().slice(0, 10);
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

    const [cls] = await t.db
      .insert(classes)
      .values({
        adviserId: userAId,
        schoolYearId: currentYearId,
        code: '4AM1',
        levelId: LEVEL_ID['4AM']!,
      })
      .returning();
    classId = cls!.id;

    studentIds = [];
    for (let i = 0; i < 2; i++) {
      const [s] = await t.db
        .insert(students)
        .values({
          adviserId: userAId,
          fullName: `تلميذ ${i + 1}`,
          normalizedName: `تلميذ ${i + 1}`,
          birthDate: '2011-05-01',
          sex: 'M',
          status: 'ACTIVE',
        })
        .returning();
      studentIds.push(s!.id);
      await t.db.insert(enrollments).values({
        studentId: s!.id,
        classId,
        schoolYearId: currentYearId,
      });
      await t.db.insert(grades).values([
        {
          adviserId: userAId,
          schoolYearId: currentYearId,
          term: 'T1',
          studentId: s!.id,
          classId,
          subjectCode: 'MATH',
          mark: i === 0 ? '8.00' : '11.00',
        },
        {
          adviserId: userAId,
          schoolYearId: currentYearId,
          term: 'T1',
          studentId: s!.id,
          classId,
          subjectCode: 'AR',
          mark: '13.00',
        },
      ]);
      await t.db.insert(termAverages).values({
        adviserId: userAId,
        schoolYearId: currentYearId,
        term: 'T1',
        studentId: s!.id,
        classId,
        value: i === 0 ? '9.50' : '12.00',
        source: 'IMPORTED',
      });
    }
  });

  it('generates a single review card, allows slot edits, and enforces isolation & overlap checks', async () => {
    const gen = await agentA.post('/api/review-cards/generate').send({
      studentId: studentIds[0],
      referenceTerm: 'T1',
      targetTerm: 'T2',
      availabilitySlots: [
        { dayOfWeek: 0, startTime: '17:00', endTime: '20:00' },
        { dayOfWeek: 2, startTime: '17:00', endTime: '19:00' },
      ],
    });
    expect(gen.status).toBe(201);
    expect(gen.body.totalWeeklyMinutes).toBe(300);
    expect(gen.body.subjects.length).toBeGreaterThanOrEqual(2);
    expect(gen.body.slots.length).toBeGreaterThanOrEqual(2);

    const cardId = gen.body.id as number;

    // Cross-adviser access rejected
    const byB = await agentB.get(`/api/review-cards/${cardId}`);
    expect(byB.status).toBe(404);

    // Overlapping slots rejected
    const badSlots = await agentA.put(`/api/review-cards/${cardId}/slots`).send({
      slots: [
        { dayOfWeek: 0, startTime: '17:00', endTime: '18:30', subjectCode: 'MATH', taskType: 'REVISION' },
        { dayOfWeek: 0, startTime: '18:00', endTime: '19:00', subjectCode: 'AR', taskType: 'EXERCISES' },
      ],
    });
    expect(badSlots.status).toBe(400);

    // Valid slot update succeeds
    const goodSlots = await agentA.put(`/api/review-cards/${cardId}/slots`).send({
      slots: [
        { dayOfWeek: 0, startTime: '17:00', endTime: '18:30', subjectCode: 'MATH', taskType: 'REVISION' },
        { dayOfWeek: 2, startTime: '17:00', endTime: '18:00', subjectCode: 'AR', taskType: 'SUMMARY' },
      ],
    });
    expect(goodSlots.status).toBe(200);
    expect(goodSlots.body.slots.length).toBe(2);
  });

  it('batch generates for a class and does not overwrite FINALIZED cards', async () => {
    // Generate and finalize student 1
    const first = await agentA.post('/api/review-cards/generate').send({
      studentId: studentIds[0],
      referenceTerm: 'T1',
      targetTerm: 'T2',
      availabilitySlots: [{ dayOfWeek: 0, startTime: '17:00', endTime: '19:00' }],
    });
    const card1Id = first.body.id as number;
    const fin = await agentA
      .patch(`/api/review-cards/${card1Id}/status`)
      .send({ status: 'FINALIZED' });
    expect(fin.status).toBe(200);
    expect(fin.body.status).toBe('FINALIZED');

    // Batch generate for the class
    const batch = await agentA.post('/api/review-cards/generate-batch').send({
      sourceType: 'CLASS',
      classId,
      referenceTerm: 'T1',
      targetTerm: 'T2',
      availabilitySlots: [
        { dayOfWeek: 0, startTime: '17:00', endTime: '19:00' },
        { dayOfWeek: 3, startTime: '17:00', endTime: '19:00' },
      ],
    });
    expect(batch.status).toBe(201);
    expect(batch.body.generatedCount).toBe(1);
    expect(batch.body.skippedFinalizedCount).toBe(1);

    // Student 1's card remains FINALIZED with 120 minutes
    const card1After = await agentA.get(`/api/review-cards/${card1Id}`);
    expect(card1After.body.status).toBe('FINALIZED');
    expect(card1After.body.totalWeeklyMinutes).toBe(120);

    // List summary includes slotsCount and topSubjectNameAr
    const listRes = await agentA.get('/api/review-cards?targetTerm=T2');
    expect(listRes.status).toBe(200);
    expect(listRes.body.length).toBe(2);
    expect(listRes.body[0].slotsCount).toBeGreaterThan(0);
    expect(listRes.body[0].topSubjectNameAr).toBeTruthy();

    // Approve all transitions remaining DRAFT cards to FINALIZED
    const approveRes = await agentA
      .post('/api/review-cards/approve-all')
      .send({ targetTerm: 'T2' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.updatedCount).toBe(1);
  });

  it('computes impact when targetTerm grades and averages exist', async () => {
    const gen = await agentA.post('/api/review-cards/generate').send({
      studentId: studentIds[0],
      referenceTerm: 'T1',
      targetTerm: 'T2',
      availabilitySlots: [{ dayOfWeek: 0, startTime: '17:00', endTime: '20:00' }],
    });
    await agentA
      .patch(`/api/review-cards/${gen.body.id}/status`)
      .send({ status: 'DELIVERED' });

    await t.db.insert(grades).values({
      adviserId: userAId,
      schoolYearId: currentYearId,
      term: 'T2',
      studentId: studentIds[0]!,
      classId,
      subjectCode: 'MATH',
      mark: '12.50',
    });
    await t.db.insert(termAverages).values({
      adviserId: userAId,
      schoolYearId: currentYearId,
      term: 'T2',
      studentId: studentIds[0]!,
      classId,
      value: '11.25',
      source: 'IMPORTED',
    });

    const impact = await agentA.get('/api/review-cards/impact?targetTerm=T2');
    expect(impact.status).toBe(200);
    expect(impact.body.totalCards).toBe(1);
    expect(impact.body.evaluatedCount).toBe(1);
    expect(impact.body.improvedCount).toBe(1);
    expect(impact.body.meanAverageDelta).toBe(1.75);
  });

  it('rejects invalid queries, invalid subjectCode, cross-adviser mutations, and locked regeneration', async () => {
    const badQuery = await agentA.get('/api/review-cards/readiness?targetTerm=INVALID');
    expect(badQuery.status).toBe(400);

    const badClassQuery = await agentA.get('/api/review-cards?classId=abc');
    expect(badClassQuery.status).toBe(400);

    const crossBatch = await agentB.post('/api/review-cards/generate-batch').send({
      sourceType: 'CLASS',
      classId,
      referenceTerm: 'T1',
      targetTerm: 'T2',
      availabilitySlots: [{ dayOfWeek: 0, startTime: '17:00', endTime: '19:00' }],
    });
    expect(crossBatch.status).toBe(404);

    const gen = await agentA.post('/api/review-cards/generate').send({
      studentId: studentIds[0],
      referenceTerm: 'T1',
      targetTerm: 'T2',
      availabilitySlots: [{ dayOfWeek: 0, startTime: '17:00', endTime: '19:00' }],
    });
    const cardId = gen.body.id as number;

    const badSubj = await agentA.put(`/api/review-cards/${cardId}/slots`).send({
      slots: [
        { dayOfWeek: 0, startTime: '17:00', endTime: '18:00', subjectCode: 'NOPE', taskType: 'REVISION' },
      ],
    });
    expect(badSubj.status).toBe(400);

    expect(
      (
        await agentB.put(`/api/review-cards/${cardId}/slots`).send({
          slots: [
            { dayOfWeek: 0, startTime: '17:00', endTime: '18:00', subjectCode: 'MATH', taskType: 'REVISION' },
          ],
        })
      ).status,
    ).toBe(404);

    expect(
      (await agentB.patch(`/api/review-cards/${cardId}/status`).send({ status: 'FINALIZED' })).status,
    ).toBe(404);

    await agentA.patch(`/api/review-cards/${cardId}/status`).send({ status: 'FINALIZED' });
    const locked = await agentA.post('/api/review-cards/generate').send({
      studentId: studentIds[0],
      referenceTerm: 'T1',
      targetTerm: 'T2',
      availabilitySlots: [{ dayOfWeek: 0, startTime: '17:00', endTime: '19:00' }],
    });
    expect(locked.status).toBe(409);
    expect(locked.body.code).toBe('REVIEW_CARD_LOCKED');
  });
});
