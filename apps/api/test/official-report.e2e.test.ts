import type { DiagnosisSnapshot, OfficialReportView } from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OwnerScope } from '../src/access/scope';
import {
  classes,
  diagnoses,
  enrollments,
  followUps,
  guidanceGroupMembers,
  guidanceGroups,
  interviewAttendance,
  interviews,
  journalEntries,
  programItems,
  schoolYears,
  students,
  taskStepSnapshots,
  tcCategories,
  technicalCards,
  terms,
} from '../src/db/schema/index';
import { OfficialReportRepository } from '../src/journal/official-report.repository';
import { createTestApp, type TestApp } from './support/app';
import { LEVEL_ID, STREAM_ID } from './support/db';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('OfficialReportRepository', () => {
  let t: TestApp;
  let repo: OfficialReportRepository;
  let establishmentId: number;
  let yearId: number;
  let adviserId: number;
  let scope: OwnerScope;
  let seq = 0;

  beforeAll(async () => {
    t = await createTestApp();
    repo = t.app.get(OfficialReportRepository);
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    seq = 0;
    establishmentId = await createEstablishment(t.db);
    yearId = (await createCurrentYear(t)).currentId;
    adviserId = (await createUser(t.db, { establishmentId })).user.id;
    scope = { adviserId, yearId, readOnly: false };
  });

  async function makeClass(owner: number, code: string, level: string, stream?: string): Promise<number> {
    const [row] = await t.db
      .insert(classes)
      .values({
        adviserId: owner,
        schoolYearId: yearId,
        code,
        levelId: LEVEL_ID[level] as number,
        specialtyId: stream ? (STREAM_ID[stream] as number) : null,
      })
      .returning();
    if (!row) throw new Error('class insert failed');
    return row.id;
  }

  async function enroll(
    owner: number,
    classId: number,
    over: Partial<typeof students.$inferInsert> & { repeating?: boolean } = {},
  ): Promise<number> {
    seq += 1;
    const { repeating, ...studentOver } = over;
    const [s] = await t.db
      .insert(students)
      .values({
        adviserId: owner,
        fullName: `طالب ${seq}`,
        normalizedName: `student ${seq}`,
        birthDate: '2009-01-01',
        sex: 'M',
        ...studentOver,
      })
      .returning();
    if (!s) throw new Error('student insert failed');
    await t.db
      .insert(enrollments)
      .values({ studentId: s.id, schoolYearId: yearId, classId, repeating: repeating ?? false });
    return s.id;
  }

  describe('sectorCounts', () => {
    it('groups enrollments by level, stream, sex and repeating', async () => {
      const se = await makeClass(adviserId, '2AS-SE-1', '2AS', 'SE');
      const first = await makeClass(adviserId, '1AS-1', '1AS');
      await enroll(adviserId, se, { sex: 'F', repeating: true });
      await enroll(adviserId, se, { sex: 'F' });
      await enroll(adviserId, se, { sex: 'M' });
      await enroll(adviserId, first, { sex: 'M' });

      const rows = await repo.sectorCounts(repo.executor, scope, { from: '2026-11-01', to: '2026-11-30' });

      expect(rows).toHaveLength(4);
      expect(rows).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ levelCode: '2AS', streamCode: 'SE', sex: 'F', repeating: true, count: 1 }),
          expect.objectContaining({ levelCode: '2AS', streamCode: 'SE', sex: 'F', repeating: false, count: 1 }),
          expect.objectContaining({ levelCode: '2AS', streamCode: 'SE', sex: 'M', repeating: false, count: 1 }),
          expect.objectContaining({ levelCode: '1AS', streamCode: null, sex: 'M', repeating: false, count: 1 }),
        ]),
      );
    });

    it('keeps later leavers and drops earlier ones', async () => {
      const cls = await makeClass(adviserId, '1AS-1', '1AS');
      await enroll(adviserId, cls, { sex: 'F', leftOn: '2026-10-15', status: 'TRANSFERRED' });
      await enroll(adviserId, cls, { sex: 'M', leftOn: '2026-11-20', status: 'TRANSFERRED' });
      const other = (await createUser(t.db, { establishmentId })).user.id;
      const otherClass = await makeClass(other, '1AS-1', '1AS');
      await enroll(other, otherClass, { sex: 'M' });

      const rows = await repo.sectorCounts(repo.executor, scope, { from: '2026-11-01', to: '2026-11-30' });

      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ levelCode: '1AS', sex: 'M', repeating: false, count: 1 });
    });
  });

  describe('programActivities', () => {
    it('returns overlapping tasks with category and progress', async () => {
      const [cat] = await t.db
        .insert(tcCategories)
        .values({ code: 'TCI', nameAr: 'إعلام', nameEn: 'Information' })
        .returning();
      const [card] = await t.db
        .insert(technicalCards)
        .values({
          adviserId,
          schoolYearId: yearId,
          origin: 'OWN',
          titleAr: 'بطاقة',
          categoryId: cat?.id ?? null,
        })
        .returning();
      const c1 = await makeClass(adviserId, '1AS-1', '1AS');
      const c2 = await makeClass(adviserId, '1AS-2', '1AS');

      const item = async (over: Partial<typeof programItems.$inferInsert>): Promise<number> => {
        const [row] = await t.db
          .insert(programItems)
          .values({
            adviserId,
            schoolYearId: yearId,
            titleAr: 'نشاط',
            plannedStart: '2026-11-05',
            plannedEnd: '2026-11-20',
            ...over,
          })
          .returning();
        if (!row) throw new Error('program item insert failed');
        return row.id;
      };

      const main = await item({
        titleAr: 'نشاط البطاقة',
        technicalCardId: card?.id,
        classIds: [c1, c2],
        status: 'DONE',
        feedback: 'تم',
      });
      await t.db.insert(taskStepSnapshots).values([
        { programItemId: main, position: 1, titleAr: 'أ', kind: 'MANUAL', doneOn: '2026-11-06' },
        { programItemId: main, position: 2, titleAr: 'ب', kind: 'MANUAL' },
      ]);
      await item({ titleAr: 'ملغى', status: 'CANCELLED' });
      await item({ titleAr: 'مؤرشف', archivedAt: new Date() });
      await item({ titleAr: 'خارج المدى', plannedStart: '2026-12-01', plannedEnd: '2026-12-10' });
      await item({ titleAr: 'مخصص' });

      const rows = await repo.programActivities(repo.executor, scope, { from: '2026-11-01', to: '2026-11-30' });

      expect(rows.map((r) => r.titleAr).sort()).toEqual(['مخصص', 'نشاط البطاقة'].sort());
      expect(rows.find((r) => r.programItemId === main)).toMatchObject({
        categoryCode: 'TCI',
        classCount: 2,
        totalSteps: 2,
        doneSteps: 1,
        levelNamesAr: ['أولى ثانوي'],
        feedback: 'تم',
      });
      expect(rows.find((r) => r.titleAr === 'مخصص')).toMatchObject({
        categoryCode: null,
        classCount: 0,
        totalSteps: 0,
        doneSteps: 0,
        levelNamesAr: [],
      });
    });
  });

  describe('programActivities as of the period end', () => {
    const range = { from: '2026-11-01', to: '2026-11-30' };

    async function item(over: Partial<typeof programItems.$inferInsert>): Promise<number> {
      const [row] = await t.db
        .insert(programItems)
        .values({
          adviserId,
          schoolYearId: yearId,
          titleAr: 'نشاط',
          plannedStart: '2026-11-05',
          plannedEnd: '2026-11-20',
          ...over,
        })
        .returning();
      if (!row) throw new Error('program item insert failed');
      return row.id;
    }

    it('counts only steps done by the period end', async () => {
      const id = await item({ status: 'IN_PROGRESS' });
      await t.db.insert(taskStepSnapshots).values([
        { programItemId: id, position: 1, titleAr: 'أ', kind: 'MANUAL', doneOn: '2026-11-30' },
        { programItemId: id, position: 2, titleAr: 'ب', kind: 'MANUAL', doneOn: '2026-12-01' },
        { programItemId: id, position: 3, titleAr: 'ج', kind: 'MANUAL' },
      ]);

      const [row] = await repo.programActivities(repo.executor, scope, range);

      expect(row).toMatchObject({ totalSteps: 3, doneSteps: 1, doneByPeriodEnd: false });
    });

    it('a task marked DONE after the period end is not done by the period end', async () => {
      // 23:30 UTC on 11-30 is already 12-01 in Algiers (UTC+1).
      const later = await item({ titleAr: 'لاحقا', status: 'DONE', doneAt: new Date('2026-11-30T23:30:00Z') });
      const inTime = await item({ titleAr: 'في الوقت', status: 'DONE', doneAt: new Date('2026-11-30T22:30:00Z') });

      const rows = await repo.programActivities(repo.executor, scope, range);

      expect(rows.find((r) => r.programItemId === later)?.doneByPeriodEnd).toBe(false);
      expect(rows.find((r) => r.programItemId === inTime)?.doneByPeriodEnd).toBe(true);
    });

    it('drops NOT_COMPLETED tasks', async () => {
      await item({ titleAr: 'لم ينجز', status: 'NOT_COMPLETED' });
      const kept = await item({ titleAr: 'مخطط' });

      const rows = await repo.programActivities(repo.executor, scope, range);

      expect(rows.map((r) => r.programItemId)).toEqual([kept]);
    });

    it("counts only the adviser's own classes, matching the audience", async () => {
      const own = await makeClass(adviserId, '1AS-1', '1AS');
      const other = (await createUser(t.db, { establishmentId })).user.id;
      const foreign = await makeClass(other, '2AS-1', '2AS');
      await item({ classIds: [own, foreign] });

      const [row] = await repo.programActivities(repo.executor, scope, range);

      expect(row).toMatchObject({ classCount: 1, levelNamesAr: ['أولى ثانوي'] });
    });
  });

  describe('care and journal', () => {
    let number = 0;

    async function interview(owner: number, over: Partial<typeof interviews.$inferInsert>): Promise<number> {
      number += 1;
      const [row] = await t.db
        .insert(interviews)
        .values({
          adviserId: owner,
          schoolYearId: yearId,
          number,
          status: 'DONE',
          conductedAt: new Date('2026-11-10T09:00:00Z'),
          ...over,
        })
        .returning();
      if (!row) throw new Error('interview insert failed');
      return row.id;
    }

    const snapshot = (titleAr: string): DiagnosisSnapshot => ({
      id: 1,
      version: 1,
      titleAr,
      categoryAr: 'ف',
      supports: [],
      supportStudents: [],
      supportCounselors: [],
      requiredProcedures: [],
      directionSheds: [],
    });

    async function group(owner: number): Promise<number> {
      const [g] = await t.db
        .insert(guidanceGroups)
        .values({ adviserId: owner, schoolYearId: yearId, nameAr: 'فوج', source: 'LIST' })
        .returning();
      if (!g) throw new Error('group insert failed');
      return g.id;
    }

    it('interviewSessions returns DONE sessions in range with attendee levels', async () => {
      const c2 = await makeClass(adviserId, '2AS-1', '2AS');
      const c1 = await makeClass(adviserId, '1AS-1', '1AS');
      const c3 = await makeClass(adviserId, '3AS-1', '3AS');
      const s2 = await enroll(adviserId, c2);
      const a1 = await enroll(adviserId, c1);
      const a2 = await enroll(adviserId, c1);
      const a3 = await enroll(adviserId, c2);
      const absent = await enroll(adviserId, c3);

      const solo = await interview(adviserId, {
        kind: 'INDIVIDUAL',
        studentId: s2,
        diagnosisSnapshot: snapshot('قلق الامتحان'),
        notes: 'سري',
        confidentialNotes: 'سري جدا',
      });
      await interview(adviserId, { studentId: s2, status: 'SCHEDULED' });
      await interview(adviserId, { studentId: s2, conductedAt: new Date('2026-12-02T09:00:00Z') });
      // 23:30 UTC on 11-30 is already 12-01 in Algiers (UTC+1): out of range.
      await interview(adviserId, { studentId: s2, conductedAt: new Date('2026-11-30T23:30:00Z') });
      const grp = await group(adviserId);
      const groupId = await interview(adviserId, { kind: 'GROUP', groupId: grp });
      await t.db.insert(interviewAttendance).values([
        { interviewId: groupId, studentId: a1, present: true },
        { interviewId: groupId, studentId: a2, present: true },
        { interviewId: groupId, studentId: a3, present: true },
        { interviewId: groupId, studentId: absent, present: false },
      ]);
      const other = (await createUser(t.db, { establishmentId })).user.id;
      const otherClass = await makeClass(other, '2AS-1', '2AS');
      const otherStudent = await enroll(other, otherClass);
      await interview(other, { studentId: otherStudent });

      const rows = await repo.interviewSessions(repo.executor, scope, { from: '2026-11-01', to: '2026-11-30' });

      expect(rows).toHaveLength(2);
      expect(rows.find((r) => r.id === solo)).toMatchObject({
        kind: 'INDIVIDUAL',
        topicAr: 'قلق الامتحان',
        withParent: false,
        levels: [{ levelCode: '2AS' }],
      });
      const g = rows.find((r) => r.id === groupId);
      expect(g?.levels).toHaveLength(3);
      expect(g?.levels.map((l) => l.levelCode).sort()).toEqual(['1AS', '1AS', '2AS']);
      for (const row of rows) {
        expect(row).not.toHaveProperty('notes');
        expect(row).not.toHaveProperty('confidentialNotes');
      }
    });

    it('followUpCases returns cases active during the range', async () => {
      const c1 = await makeClass(adviserId, '1AS-1', '1AS');
      const c2 = await makeClass(adviserId, '2AS-1', '2AS');
      const s1 = await enroll(adviserId, c1);
      const s2 = await enroll(adviserId, c2);
      const [diag] = await t.db
        .insert(diagnoses)
        .values({ categoryAr: 'ف', titleAr: 'صعوبات التعلم' })
        .returning();
      let fuNumber = 0;
      const followUp = async (over: Partial<typeof followUps.$inferInsert>): Promise<number> => {
        fuNumber += 1;
        const [row] = await t.db
          .insert(followUps)
          .values({
            adviserId,
            schoolYearId: yearId,
            number: fuNumber,
            titleAr: 'متابعة',
            openedOn: '2026-10-01',
            lastActivityOn: '2026-10-01',
            studentId: s1,
            diagnosisId: diag?.id ?? null,
            ...over,
          })
          .returning();
        if (!row) throw new Error('follow-up insert failed');
        return row.id;
      };

      const open = await followUp({});
      await followUp({ closedOn: '2026-10-20' });
      await followUp({ openedOn: '2026-12-03' });
      await followUp({ archivedAt: new Date() });
      const grp = await group(adviserId);
      await t.db.insert(guidanceGroupMembers).values([
        { groupId: grp, studentId: s1 },
        { groupId: grp, studentId: s2 },
      ]);
      const grouped = await followUp({ kind: 'GROUP', studentId: null, groupId: grp, diagnosisId: null });
      const other = (await createUser(t.db, { establishmentId })).user.id;
      const otherClass = await makeClass(other, '1AS-1', '1AS');
      const otherStudent = await enroll(other, otherClass);
      await t.db.insert(followUps).values({
        adviserId: other,
        schoolYearId: yearId,
        titleAr: 'آخر',
        openedOn: '2026-10-01',
        lastActivityOn: '2026-10-01',
        studentId: otherStudent,
      });

      const rows = await repo.followUpCases(repo.executor, scope, { from: '2026-11-01', to: '2026-11-30' });

      expect(rows.map((r) => r.id).sort()).toEqual([open, grouped].sort());
      expect(rows.find((r) => r.id === open)).toMatchObject({
        kind: 'INDIVIDUAL',
        withParent: false,
        topicAr: 'صعوبات التعلم',
        levels: [{ levelCode: '1AS' }],
      });
      const g = rows.find((r) => r.id === grouped);
      expect(g?.levels).toHaveLength(2);
      expect(g?.topicAr).toBeNull();
    });

    it('journalItems filters by type and range', async () => {
      const entry = async (owner: number, date: string, activityType: 'COUNCIL' | 'MEETING', titleAr: string) => {
        await t.db
          .insert(journalEntries)
          .values({ adviserId: owner, schoolYearId: yearId, date, activityType, titleAr });
      };
      await entry(adviserId, '2026-11-12', 'COUNCIL', 'مجلس القسم');
      await entry(adviserId, '2026-11-15', 'MEETING', 'اجتماع');
      await entry(adviserId, '2026-12-01', 'COUNCIL', 'خارج المدى');
      const other = (await createUser(t.db, { establishmentId })).user.id;
      await entry(other, '2026-11-12', 'COUNCIL', 'مجلس آخر');
      const range = { from: '2026-11-01', to: '2026-11-30' };

      const councils = await repo.journalItems(repo.executor, scope, range, ['COUNCIL']);
      const rest = await repo.journalItems(repo.executor, scope, range, ['MEETING', 'OTHER']);

      expect(councils).toEqual([{ date: '2026-11-12', titleAr: 'مجلس القسم' }]);
      expect(rest).toEqual([{ date: '2026-11-15', titleAr: 'اجتماع' }]);
    });

    it('informationSessions returns owned sessions in range with their audience, never notes', async () => {
      const session = async (owner: number, date: string, titleAr: string, audience: string | null) => {
        await t.db.insert(journalEntries).values({
          adviserId: owner,
          schoolYearId: yearId,
          date,
          activityType: 'INFORMATION_SESSION',
          titleAr,
          audience,
          notes: 'ملاحظة',
        });
      };
      await session(adviserId, '2026-11-20', 'الشعب', null);
      await session(adviserId, '2026-11-08', 'الجامعة', 'تلاميذ 3 ثانوي');
      await session(adviserId, '2026-10-30', 'خارج المدى', null);
      await t.db
        .insert(journalEntries)
        .values({ adviserId, schoolYearId: yearId, date: '2026-11-09', activityType: 'MEETING', titleAr: 'اجتماع' });
      const other = (await createUser(t.db, { establishmentId })).user.id;
      await session(other, '2026-11-10', 'آخر', null);

      const rows = await repo.informationSessions(repo.executor, scope, { from: '2026-11-01', to: '2026-11-30' });

      expect(rows).toEqual([
        { date: '2026-11-08', titleAr: 'الجامعة', audienceAr: 'تلاميذ 3 ثانوي' },
        { date: '2026-11-20', titleAr: 'الشعب', audienceAr: null },
      ]);
    });
  });

  describe('reportContext', () => {
    it('prefers the establishment school type', async () => {
      const middle = await createEstablishment(t.db, 'متوسطة', 'MIDDLE');
      const { user } = await createUser(t.db, { establishmentId: middle, schoolType: 'SECONDARY' });
      const ctx = await repo.reportContext(repo.executor, { adviserId: user.id, yearId, readOnly: false });
      expect(ctx).toEqual({
        establishmentSchoolType: 'MIDDLE',
        userSchoolType: 'SECONDARY',
        adviserName: user.fullName,
      });
    });

    it('returns a null establishment type for a user without an establishment', async () => {
      const { user } = await createUser(t.db, { establishmentId: null, schoolType: 'PRIMARY' });
      const ctx = await repo.reportContext(repo.executor, { adviserId: user.id, yearId, readOnly: false });
      expect(ctx).toMatchObject({ establishmentSchoolType: null, userSchoolType: 'PRIMARY' });
    });
  });
});

describe('GET /api/journal/official-reports/:kind', () => {
  let t: TestApp;
  let establishmentId: number;
  let yearId: number;
  let seq = 0;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    seq = 0;
    establishmentId = await createEstablishment(t.db);
    yearId = (await createCurrentYear(t)).currentId;
  });

  async function adviser(estId = establishmentId) {
    const { user, password } = await createUser(t.db, { establishmentId: estId });
    return { id: user.id, fullName: user.fullName, agent: await loginAgent(t, user.email, password) };
  }

  async function category(code: string, nameAr: string): Promise<number> {
    const [row] = await t.db
      .insert(tcCategories)
      .values({ code, nameAr, nameEn: code })
      .onConflictDoUpdate({ target: tcCategories.code, set: { nameAr } })
      .returning();
    if (!row) throw new Error('category insert failed');
    return row.id;
  }

  /** Seeds one adviser's month: an information task, a done guidance task, an interview, a repeater, a council. */
  async function seedMonth(owner: number): Promise<void> {
    const tci = await category('TCI', 'إعلام');
    const tc0 = await category('TC0', 'توجيه');
    const task = async (titleAr: string, categoryId: number, over: Partial<typeof programItems.$inferInsert> = {}) => {
      const [card] = await t.db
        .insert(technicalCards)
        .values({ adviserId: owner, schoolYearId: yearId, origin: 'OWN', titleAr: 'بطاقة', categoryId })
        .returning();
      await t.db.insert(programItems).values({
        adviserId: owner,
        schoolYearId: yearId,
        titleAr,
        plannedStart: '2026-11-05',
        plannedEnd: '2026-11-20',
        technicalCardId: card?.id,
        ...over,
      });
    };
    await task('مهمة إعلام', tci);
    // §3 prints a guidance task only once it was worked on by the period end.
    await task('مهمة توجيه', tc0, { status: 'DONE', doneAt: new Date('2026-11-18T10:00:00Z') });

    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: owner, schoolYearId: yearId, code: `2AS-${owner}`, levelId: LEVEL_ID['2AS'] as number })
      .returning();
    if (!cls) throw new Error('class insert failed');
    seq += 1;
    const [stu] = await t.db
      .insert(students)
      .values({
        adviserId: owner,
        fullName: `طالبة ${seq}`,
        normalizedName: `s${owner}-${seq}`,
        birthDate: '2009-01-01',
        sex: 'F',
      })
      .returning();
    if (!stu) throw new Error('student insert failed');
    await t.db.insert(enrollments).values({ studentId: stu.id, schoolYearId: yearId, classId: cls.id, repeating: true });
    await t.db.insert(interviews).values({
      adviserId: owner,
      schoolYearId: yearId,
      number: 1,
      status: 'DONE',
      studentId: stu.id,
      withParent: true,
      conductedAt: new Date('2026-11-10T09:00:00Z'),
      notes: 'ملاحظة-خاصة',
      confidentialNotes: 'سري-جدا',
    });
    await t.db.insert(journalEntries).values({
      adviserId: owner,
      schoolYearId: yearId,
      date: '2026-11-12',
      activityType: 'COUNCIL',
      titleAr: 'مجلس القسم',
    });
  }

  const get = (agent: Agent, path: string) => agent.get(`/api/journal/official-reports/${path}`);

  it("monthly report is filled from the adviser's data", async () => {
    const a = await adviser();
    await seedMonth(a.id);

    const res = await get(a.agent, 'monthly?period=2026-11');
    const body = res.body as OfficialReportView;

    expect(res.status).toBe(200);
    expect(body.period).toEqual({ label: '2026-11', from: '2026-11-01', to: '2026-11-30' });
    expect(body.schoolType).toBe('SECONDARY');
    expect(body.adviserName).toBe(a.fullName);
    expect(body.information.students[0]?.titleAr).toBe('مهمة إعلام');
    expect(body.guidance[0]?.titleAr).toBe('مهمة توجيه');
    expect(body.care.studentInterviews).toEqual(
      expect.arrayContaining([expect.objectContaining({ levelCode: '2AS', count: 1 })]),
    );
    expect(body.care.parentInterviews).toBe(1);
    expect(body.care.repeaters).toEqual({ total: 1, girls: 1 });
    expect(body.evaluation.councils[0]?.date).toBe('2026-11-12');
    expect(body.information.sessions).toEqual([]);
  });

  it('prints information sessions and progress as of the period end', async () => {
    const a = await adviser();
    const tci = await category('TCI', 'إعلام');
    const [card] = await t.db
      .insert(technicalCards)
      .values({ adviserId: a.id, schoolYearId: yearId, origin: 'OWN', titleAr: 'بطاقة', categoryId: tci })
      .returning();
    await t.db.insert(programItems).values({
      adviserId: a.id,
      schoolYearId: yearId,
      titleAr: 'أنجزت لاحقا',
      plannedStart: '2026-11-05',
      plannedEnd: '2026-11-20',
      status: 'DONE',
      doneAt: new Date('2026-12-03T10:00:00Z'),
      technicalCardId: card?.id,
    });
    await t.db.insert(journalEntries).values({
      adviserId: a.id,
      schoolYearId: yearId,
      date: '2026-11-18',
      activityType: 'INFORMATION_SESSION',
      titleAr: 'حصة إعلامية',
      audience: 'أولياء',
    });

    const res = await get(a.agent, 'monthly?period=2026-11');
    const body = res.body as OfficialReportView;

    expect(res.status).toBe(200);
    expect(body.information.students).toEqual([
      expect.objectContaining({ titleAr: 'أنجزت لاحقا', status: 'DONE', progressPct: 0 }),
    ]);
    expect(body.information.sessions).toEqual([{ date: '2026-11-18', titleAr: 'حصة إعلامية', audienceAr: 'أولياء' }]);
  });

  it('term and annual use term and year dates', async () => {
    const a = await adviser();
    await t.db.insert(terms).values({ schoolYearId: yearId, term: 'T2', startsOn: '2026-01-04', endsOn: '2026-03-19' });
    const [year] = await t.db.select().from(schoolYears).where(eq(schoolYears.id, yearId));

    const term = await get(a.agent, 'term?period=T2');
    const annual = await get(a.agent, 'annual');

    expect(term.status).toBe(200);
    expect(term.body.period).toMatchObject({ from: '2026-01-04', to: '2026-03-19' });
    expect(annual.status).toBe(200);
    expect(annual.body.period).toMatchObject({ from: year?.startsOn, to: year?.endsOn });
  });

  it('rejects unknown kinds and bad periods', async () => {
    const a = await adviser();

    const daily = await get(a.agent, 'daily');
    const weekly = await get(a.agent, 'weekly');
    const bad = await get(a.agent, 'monthly?period=2026-1x');
    const t4 = await get(a.agent, 'term?period=T4');
    const month13 = await get(a.agent, 'monthly?period=2026-13');
    const month00 = await get(a.agent, 'monthly?period=2026-00');

    expect(daily.status).toBe(404);
    expect(daily.body.code).toBe('NOT_FOUND');
    expect(weekly.status).toBe(404);
    expect(bad.status).toBe(400);
    expect(t4.status).toBe(404);
    for (const res of [month13, month00]) {
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION');
    }
  });

  it("adviser B sees none of adviser A's data", async () => {
    const a = await adviser();
    await seedMonth(a.id);
    const b = await adviser();

    const res = await get(b.agent, 'monthly?period=2026-11');
    const body = res.body as OfficialReportView;

    expect(res.status).toBe(200);
    expect(body.sector.levels).toEqual([]);
    expect(body.information).toEqual({ students: [], sessions: [] });
    expect(body.guidance).toEqual([]);
    expect(body.care.studentInterviews).toEqual([]);
    expect(body.care.followUps).toEqual([]);
    expect(body.care.parentInterviews).toBe(0);
    expect(body.care.repeaters).toEqual({ total: 0, girls: 0 });
    expect(body.evaluation).toEqual({ councils: [], otherActivities: [] });
  });

  it('confidential text never leaves the API', async () => {
    const a = await adviser();
    await seedMonth(a.id);

    const res = await get(a.agent, 'monthly?period=2026-11');

    expect(res.status).toBe(200);
    const text = JSON.stringify(res.body);
    expect(text).not.toContain('سري-جدا');
    expect(text).not.toContain('ملاحظة-خاصة');
  });

  it('middle-school adviser gets the middle layout type', async () => {
    const middle = await createEstablishment(t.db, 'متوسطة', 'MIDDLE');
    const a = await adviser(middle);

    const res = await get(a.agent, 'monthly?period=2026-11');

    expect(res.status).toBe(200);
    expect(res.body.schoolType).toBe('MIDDLE');
  });
});
