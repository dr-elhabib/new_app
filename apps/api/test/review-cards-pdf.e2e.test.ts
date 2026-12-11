import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { classes, enrollments, grades, students, terms } from '../src/db/schema/index';
import { seedCurriculum } from '../src/db/seeds/curriculum';
import { createTestApp, type TestApp } from './support/app';
import { LEVEL_ID } from './support/db';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Review cards Typst PDF rendering', () => {
  let t: TestApp;
  let agentA: Agent;
  let agentB: Agent;
  let cardId: number;
  let batchId: number;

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
    const { currentId: currentYearId } = await createCurrentYear(t);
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
        adviserId: userA.user.id,
        schoolYearId: currentYearId,
        code: '4AM1',
        levelId: LEVEL_ID['4AM']!,
      })
      .returning();
    const [stu] = await t.db
      .insert(students)
      .values({
        adviserId: userA.user.id,
        fullName: 'تلميذ الطباعة',
        normalizedName: 'تلميذ الطباعة',
        birthDate: '2011-05-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();
    await t.db.insert(enrollments).values({
      studentId: stu!.id,
      classId: cls!.id,
      schoolYearId: currentYearId,
    });
    await t.db.insert(grades).values([
      {
        adviserId: userA.user.id,
        schoolYearId: currentYearId,
        term: 'T1',
        studentId: stu!.id,
        classId: cls!.id,
        subjectCode: 'MATH',
        mark: '9.50',
      },
      {
        adviserId: userA.user.id,
        schoolYearId: currentYearId,
        term: 'T1',
        studentId: stu!.id,
        classId: cls!.id,
        subjectCode: 'AR',
        mark: '12.00',
      },
    ]);

    const batchRes = await agentA.post('/api/review-cards/generate-batch').send({
      sourceType: 'CLASS',
      classId: cls!.id,
      referenceTerm: 'T1',
      targetTerm: 'T2',
      availabilitySlots: [
        { dayOfWeek: 0, startTime: '17:00', endTime: '19:00' },
        { dayOfWeek: 2, startTime: '17:00', endTime: '19:00' },
      ],
    });
    batchId = batchRes.body.batchId as number;
    cardId = batchRes.body.cardIds[0] as number;
  });

  it('renders single card and batch PDFs and enforces adviser isolation', async () => {
    const single = await agentA.get(`/api/review-cards/${cardId}/pdf`);
    expect(single.status).toBe(200);
    expect(single.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(single.body).subarray(0, 5).toString('utf8')).toBe('%PDF-');

    const batch = await agentA.get(`/api/review-cards/batches/${batchId}/pdf`);
    expect(batch.status).toBe(200);
    expect(batch.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(batch.body).subarray(0, 5).toString('utf8')).toBe('%PDF-');

    const byB = await agentB.get(`/api/review-cards/${cardId}/pdf`);
    expect(byB.status).toBe(404);
  });
});
