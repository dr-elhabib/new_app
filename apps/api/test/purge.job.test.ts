import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, classes, enrollments, interviews, schoolYears, students } from '../src/db/schema/index';
import { PurgeJob } from '../src/students/purge.job';
import { createTestApp, type TestApp } from './support/app';
import { createEstablishment, createUser } from './support/users';
import { LEVEL_ID } from './support/db';

describe('Sensitive-data purge (2.11, decision 0.6)', () => {
  let t: TestApp;
  let adviserId: number;
  let yearY: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    const establishmentId = await createEstablishment(t.db);
    adviserId = (await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId, schoolType: 'SECONDARY' })).user.id;
    const [y] = await t.db
      .insert(schoolYears)
      .values({ label: '2023/2024', startsOn: '2023-09-01', endsOn: '2024-07-05', published: true })
      .returning();
    await t.db
      .insert(schoolYears)
      .values({ label: '2024/2025', startsOn: '2024-09-01', endsOn: '2025-07-05', published: true });
    yearY = y!.id;
  });

  async function student(over: Partial<typeof students.$inferInsert> = {}) {
    const [s] = await t.db
      .insert(students)
      .values({
        adviserId,
        fullName: 'تلميذ',
        normalizedName: 'تلميذ',
        birthDate: '2008-01-01',
        sex: 'M',
        status: 'TRANSFERRED',
        leftOn: '2024-03-10',
        specialNeeds: 'احتياجات خاصة',
        healthNotes: 'ربو',
        isOrphan: true,
        ...over,
      })
      .returning();
    const [iv] = await t.db
      .insert(interviews)
      .values({
        adviserId,
        schoolYearId: yearY,
        number: s!.id,
        studentId: s!.id,
        notes: 'ملاحظة عادية',
        confidentialNotes: 'سرّي',
      })
      .returning();
    return { id: s!.id, interviewId: iv!.id };
  }

  const job = () => t.app.get(PurgeJob);
  const row = async (id: number) => (await t.db.select().from(students).where(eq(students.id, id)))[0]!;
  const iv = async (id: number) => (await t.db.select().from(interviews).where(eq(interviews.id, id)))[0]!;

  it('student who left in year Y is purged after Y+1 ends, not before', async () => {
    const s = await student();
    expect(await job().runOnce('2025-07-05')).toEqual({ students: 0, interviews: 0 });
    expect((await row(s.id)).healthNotes).toBe('ربو');

    expect(await job().runOnce('2025-07-06')).toEqual({ students: 1, interviews: 1 });
    const purged = await row(s.id);
    expect(purged).toMatchObject({ specialNeeds: null, healthNotes: null, isOrphan: null });
    expect(purged.sensitivePurgedAt).not.toBeNull();

    const audit = await t.db.select().from(auditLog).where(eq(auditLog.action, 'SENSITIVE_DATA_PURGED'));
    expect(audit).toHaveLength(1);
    expect(audit[0]!.meta).not.toContain('تلميذ');
  });

  it('a summer-gap departure belongs to the year that just ended', async () => {
    const s = await student({ leftOn: '2024-08-01' });
    expect((await job().runOnce('2025-07-05')).students).toBe(0);
    expect((await job().runOnce('2025-07-06')).students).toBe(1);
    expect((await row(s.id)).healthNotes).toBeNull();
  });

  it('grades, enrollments and non-confidential interview notes stay', async () => {
    const s = await student();
    const [c] = await t.db.insert(classes).values({ adviserId, schoolYearId: yearY, code: '2AS1', levelId: LEVEL_ID['2AS']! }).returning();
    await t.db.insert(enrollments).values({ studentId: s.id, classId: c!.id, schoolYearId: yearY });
    await job().runOnce('2025-07-06');

    const after = await iv(s.interviewId);
    expect(after).toMatchObject({ notes: 'ملاحظة عادية', confidentialNotes: null });
    expect(await t.db.select().from(enrollments).where(eq(enrollments.studentId, s.id))).toHaveLength(1);
    expect((await row(s.id)).fullName).toBe('تلميذ');
  });

  it('restored student is never purged', async () => {
    const s = await student({ status: 'ACTIVE', leftOn: null });
    expect((await job().runOnce('2030-01-01')).students).toBe(0);
    expect((await row(s.id)).healthNotes).toBe('ربو');
    expect((await iv(s.interviewId)).confidentialNotes).toBe('سرّي');
  });

  it('running twice purges nothing new', async () => {
    await student();
    expect((await job().runOnce('2025-07-06')).students).toBe(1);
    expect(await job().runOnce('2025-07-07')).toEqual({ students: 0, interviews: 0 });
  });
});
