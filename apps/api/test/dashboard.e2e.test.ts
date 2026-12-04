import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { normalizeName, schoolWeekOf, todayInAlgiers, weekDates } from '@oriachad/shared';
import { SchoolYearService } from '../src/access/school-year.service';
import {
  classes,
  enrollments,
  followUps,
  grades,
  professorAssignments,
  professors,
  professorYears,
  schoolYears,
  students,
  terms,
} from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';
import { LEVEL_ID } from './support/db';

describe('Today home and setup wizard (2.19, 2.20)', () => {
  let t: TestApp;
  let establishmentId: number;
  let currentId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    currentId = (await createCurrentYear(t)).currentId;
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

  const today = () => todayInAlgiers();
  const shift = (days: number) =>
    new Date(Date.parse(`${today()}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

  it('empty adviser sees all setup steps false', async () => {
    const { agent } = await adviser();
    const res = await agent.get('/api/dashboard/today');
    expect(res.status).toBe(200);
    expect(res.body.today).toBe(today());
    expect(res.body.setup).toEqual({
      profile: false,
      staff: false,
      students: false,
      classes: false,
      professors: false,
      yearProgram: false,
    });
    expect(res.body.gradeProgress).toBeNull();
    expect(res.body.interviewsToday).toEqual([]);
    expect(res.body.tasksThisWeek).toEqual([]);
    expect(res.body.overdueTasks).toEqual([]);
    expect(res.body.staleFollowUps).toEqual([]);
  });

  it('each setup step turns true after its data exists', async () => {
    const { agent, id } = await adviser();

    await agent.put('/api/profile').send({ regime: 'EXTERNAT', phone: '0550000000' });
    let res = await agent.get('/api/dashboard/today');
    expect(res.body.setup.profile).toBe(true);
    expect(res.body.setup.staff).toBe(false);

    await agent.post('/api/staff').send({ role: 'DIRECTOR', fullName: 'المدير' });
    res = await agent.get('/api/dashboard/today');
    expect(res.body.setup.staff).toBe(true);
    expect(res.body.setup.students).toBe(false);

    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: id, schoolYearId: currentId, code: '1AS1', levelId: LEVEL_ID['1AS']! })
      .returning();
    const [student] = await t.db
      .insert(students)
      .values({
        adviserId: id,
        fullName: 'تلميذ',
        normalizedName: normalizeName('تلميذ'),
        birthDate: '2009-01-01',
        sex: 'M',
      })
      .returning();
    await t.db
      .insert(enrollments)
      .values({ studentId: student!.id, schoolYearId: currentId, classId: cls!.id });
    res = await agent.get('/api/dashboard/today');
    expect(res.body.setup.students).toBe(true);
    expect(res.body.setup.classes).toBe(false);

    await t.db
      .update(classes)
      .set({ breakSlots: [{ day: 0, period: 1 }] })
      .where(eq(classes.id, cls!.id));
    res = await agent.get('/api/dashboard/today');
    expect(res.body.setup.classes).toBe(true);
    expect(res.body.setup.professors).toBe(false);

    const [prof] = await t.db
      .insert(professors)
      .values({
        adviserId: id,
        fullName: 'أستاذ',
        normalizedName: normalizeName('أستاذ'),
        subjectCode: 'MATH',
      })
      .returning();
    await t.db.insert(professorYears).values({ professorId: prof!.id, schoolYearId: currentId });
    res = await agent.get('/api/dashboard/today');
    expect(res.body.setup.professors).toBe(true);
    expect(res.body.setup.yearProgram).toBe(false);

    const item = await agent
      .post('/api/program/year/items')
      .send({ titleAr: 'نشاط', plannedStart: shift(-5), plannedEnd: shift(-4) });
    expect(item.status).toBe(201);
    res = await agent.get('/api/dashboard/today');
    expect(res.body.setup).toEqual({
      profile: true,
      staff: true,
      students: true,
      classes: true,
      professors: true,
      yearProgram: true,
    });
  });

  it('interviews today uses the Algiers date', async () => {
    const { agent } = await adviser();
    const inside = await agent
      .post('/api/interviews')
      .send({ scheduledAt: `${today()}T22:30:00.000Z` });
    expect(inside.status).toBe(201);
    const afterMidnight = await agent
      .post('/api/interviews')
      .send({ scheduledAt: `${today()}T23:30:00.000Z` });
    expect(afterMidnight.status).toBe(201);

    const res = await agent.get('/api/dashboard/today');
    expect(res.body.interviewsToday.map((i: { id: number }) => i.id)).toEqual([inside.body.id]);
  });

  it('lists this week tasks and overdue tasks', async () => {
    const { agent } = await adviser();
    const [year] = await t.db
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, currentId));
    const dates = weekDates(schoolWeekOf(today(), year!.startsOn), year!.startsOn);
    const beforeWeek = new Date(Date.parse(`${dates[0]}T00:00:00Z`) - 86400000)
      .toISOString()
      .slice(0, 10);

    const week = await agent
      .post('/api/program/year/items')
      .send({ titleAr: 'مهمة الأسبوع', plannedStart: dates[1], plannedEnd: dates[4] });
    expect(week.status).toBe(201);
    const late = await agent
      .post('/api/program/year/items')
      .send({ titleAr: 'مهمة متأخرة', plannedStart: beforeWeek, plannedEnd: beforeWeek });
    expect(late.status).toBe(201);

    const res = await agent.get('/api/dashboard/today');
    expect(res.body.tasksThisWeek.map((i: { id: number }) => i.id)).toContain(week.body.id);
    expect(res.body.overdueTasks.map((i: { id: number }) => i.id)).toContain(late.body.id);
  });

  it('includes tasks matched by runMonth and runWeek in tasksThisWeek', async () => {
    const { agent } = await adviser();
    const today = todayInAlgiers();
    const runMonth = Number(today.slice(5, 7));
    const runWeek = Math.min(4, Math.ceil(Number(today.slice(8, 10)) / 7));

    const card = await agent.post('/api/cards').send({
      titleAr: 'مهمة شهرية أسبوعية',
      category: 'OTHER',
      runMonth,
      runWeek,
      steps: [{ position: 1, titleAr: 'خطوة', kind: 'MANUAL', target: null, dependsOnPositions: [] }],
    });
    expect(card.status).toBe(201);
    await agent.post('/api/program/year/build').send({ cardIds: [card.body.id] });

    const res = await agent.get('/api/dashboard/today');
    expect(
      res.body.tasksThisWeek.some(
        (i: { technicalCardId: number | null; runMonth?: number | null; runWeek?: number | null }) =>
          i.technicalCardId === card.body.id && i.runMonth === runMonth && i.runWeek === runWeek,
      ),
    ).toBe(true);

    // Also include a task from a distant date when placed into this week's week_slots.
    const distant = await agent
      .post('/api/program/year/items')
      .send({ titleAr: 'مهمة منقولة لهذا الأسبوع', plannedStart: '2026-01-01', plannedEnd: '2026-01-02' });
    expect(distant.status).toBe(201);
    const [year] = await t.db.select().from(schoolYears).where(eq(schoolYears.id, currentId));
    const currentWeek = Math.max(1, schoolWeekOf(today, year!.startsOn));
    await agent
      .put(`/api/program/week/${currentWeek}/slots/0/1`)
      .send({ programItemId: distant.body.id });

    const resWithSlot = await agent.get('/api/dashboard/today');
    expect(resWithSlot.body.tasksThisWeek.map((i: { id: number }) => i.id)).toContain(
      distant.body.id,
    );

    // Permanent cards span the whole school year and are always in tasksThisWeek.
    const permCard = await agent.post('/api/cards').send({
      titleAr: 'إجراء مقابلات إرشادية دائمة',
      category: 'OTHER',
      timeType: 'PERMANENT',
      isPermanent: true,
      steps: [{ position: 1, titleAr: 'خطوة', kind: 'MANUAL', target: null, dependsOnPositions: [] }],
    });
    expect(permCard.status).toBe(201);
    await agent.post('/api/program/year/build').send({ cardIds: [permCard.body.id] });

    const resPerm = await agent.get('/api/dashboard/today');
    const permTask = resPerm.body.tasksThisWeek.find(
      (i: { technicalCardId: number | null }) => i.technicalCardId === permCard.body.id,
    );
    expect(permTask).toMatchObject({
      isPermanent: true,
      plannedStart: year!.startsOn,
      plannedEnd: year!.endsOn,
      overdue: false,
    });
  });

  it('lists stale follow-ups only', async () => {
    const { agent, id } = await adviser();
    const [student] = await t.db
      .insert(students)
      .values({
        adviserId: id,
        fullName: 'تلميذ متابعة',
        normalizedName: normalizeName('تلميذ متابعة'),
        birthDate: '2009-01-01',
        sex: 'M',
      })
      .returning();
    const [stale] = await t.db
      .insert(followUps)
      .values({
        adviserId: id,
        schoolYearId: currentId,
        studentId: student!.id,
        titleAr: 'متابعة قديمة',
        openedOn: shift(-40),
        lastActivityOn: shift(-30),
      })
      .returning();
    await t.db.insert(followUps).values({
      adviserId: id,
      schoolYearId: currentId,
      studentId: student!.id,
      titleAr: 'متابعة حديثة',
      openedOn: today(),
      lastActivityOn: today(),
    });

    const res = await agent.get('/api/dashboard/today');
    expect(res.body.staleFollowUps.map((f: { id: number }) => f.id)).toEqual([stale!.id]);
  });

  it('search finds أحمد when typing احمد', async () => {
    const { agent, id } = await adviser();
    await t.db.insert(students).values({
      adviserId: id,
      fullName: 'أحمد بن علي',
      normalizedName: normalizeName('أحمد بن علي'),
      birthDate: '2009-01-01',
      sex: 'M',
    });

    const res = await agent.get(`/api/students/search?q=${encodeURIComponent('احمد')}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ fullName: 'أحمد بن علي' });

    expect((await agent.get('/api/students/search?q=%D8%A7')).body).toEqual([]);
  });

  it('grade progress uses the term containing today and its lock', async () => {
    const { agent, id } = await adviser();
    const y = new Date().getUTCFullYear();
    const [year] = await t.db
      .insert(schoolYears)
      .values({
        label: `${y}/${y + 1}`,
        startsOn: shift(-10),
        endsOn: shift(300),
        published: true,
      })
      .returning();
    t.app.get(SchoolYearService).invalidate();
    const yearId = year!.id;
    await t.db
      .insert(terms)
      .values({ schoolYearId: yearId, term: 'T1', startsOn: shift(-5), endsOn: shift(5) });

    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: id, schoolYearId: yearId, code: '1AS1', levelId: LEVEL_ID['1AS']! })
      .returning();
    const [student] = await t.db
      .insert(students)
      .values({
        adviserId: id,
        fullName: 'تلميذ نقاط',
        normalizedName: normalizeName('تلميذ نقاط'),
        birthDate: '2009-01-01',
        sex: 'M',
      })
      .returning();
    await t.db
      .insert(enrollments)
      .values({ studentId: student!.id, schoolYearId: yearId, classId: cls!.id });
    const [math] = await t.db
      .insert(professors)
      .values({
        adviserId: id,
        fullName: 'أستاذ رياضيات',
        normalizedName: normalizeName('أستاذ رياضيات'),
        subjectCode: 'MATH',
      })
      .returning();
    const [arabic] = await t.db
      .insert(professors)
      .values({
        adviserId: id,
        fullName: 'أستاذ عربية',
        normalizedName: normalizeName('أستاذ عربية'),
        subjectCode: 'AR',
      })
      .returning();
    await t.db.insert(professorAssignments).values([
      { professorId: math!.id, classId: cls!.id, subjectCode: 'MATH', schoolYearId: yearId },
      { professorId: arabic!.id, classId: cls!.id, subjectCode: 'AR', schoolYearId: yearId },
    ]);
    await t.db.insert(grades).values({
      adviserId: id,
      schoolYearId: yearId,
      term: 'T1',
      studentId: student!.id,
      classId: cls!.id,
      subjectCode: 'AR',
      mark: '12.00',
    });

    let res = await agent.get('/api/dashboard/today');
    expect(res.body.gradeProgress).toEqual({
      term: 'T1',
      percent: 50,
      locked: false,
      classesDone: 0,
      classesTotal: 1,
    });

    await agent.post('/api/grades/lock').send({ term: 'T1' });
    res = await agent.get('/api/dashboard/today');
    expect(res.body.gradeProgress).toEqual({
      term: 'T1',
      percent: 50,
      locked: true,
      classesDone: 0,
      classesTotal: 1,
    });
  });

  it('falls back to the last ended term when none contains today', async () => {
    const { agent } = await adviser();
    const y = new Date().getUTCFullYear();
    const [year] = await t.db
      .insert(schoolYears)
      .values({
        label: `${y}/${y + 1}`,
        startsOn: shift(-100),
        endsOn: shift(200),
        published: true,
      })
      .returning();
    t.app.get(SchoolYearService).invalidate();
    await t.db.insert(terms).values([
      { schoolYearId: year!.id, term: 'T1', startsOn: shift(-90), endsOn: shift(-60) },
      { schoolYearId: year!.id, term: 'T2', startsOn: shift(-59), endsOn: shift(-10) },
      { schoolYearId: year!.id, term: 'T3', startsOn: shift(20), endsOn: shift(80) },
    ]);

    const res = await agent.get('/api/dashboard/today');
    expect(res.body.gradeProgress).toEqual({
      term: 'T2',
      percent: 0,
      locked: false,
      classesDone: 0,
      classesTotal: 0,
    });
  });
});
