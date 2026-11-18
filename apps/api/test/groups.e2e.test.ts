import type { Agent } from 'supertest';
import { LEVEL_ID } from './support/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GroupsService } from '../src/casework/groups.service';
import { classes, diagnoses, enrollments, students } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Guidance groups (2.25)', () => {
  let t: TestApp;
  let establishmentId: number;
  let yearId: number;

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

  async function addStudent(adviserId: number, name: string, status: 'ACTIVE' | 'TRANSFERRED' = 'ACTIVE') {
    const [s] = await t.db
      .insert(students)
      .values({ adviserId, fullName: name, normalizedName: name, birthDate: '2009-01-01', sex: 'M', status })
      .returning();
    return s!.id;
  }

  async function classWith(adviserId: number, code: string, studentIds: number[]) {
    const [c] = await t.db
      .insert(classes)
      .values({ adviserId, schoolYearId: yearId, code, levelId: LEVEL_ID['1AS']! })
      .returning();
    if (studentIds.length) {
      await t.db
        .insert(enrollments)
        .values(studentIds.map((studentId) => ({ studentId, classId: c!.id, schoolYearId: yearId })));
    }
    return c!.id;
  }

  const memberIds = (body: { members: Array<{ studentId: number }> }) =>
    body.members.map((m) => m.studentId).sort((a, b) => a - b);

  it('group from a class takes its active students', async () => {
    const { agent, id } = await adviser();
    const a = await addStudent(id, 'أحمد');
    const b = await addStudent(id, 'بلال');
    const gone = await addStudent(id, 'جمال', 'TRANSFERRED');
    const classId = await classWith(id, '1AS1', [a, b, gone]);

    const res = await agent.post('/api/groups').send({ nameAr: 'فوج 1', source: 'CLASS', classIds: [classId] });
    expect(res.status).toBe(201);
    const group = await agent.get(`/api/groups/${res.body.id}`);
    expect(memberIds(group.body)).toEqual([a, b]);
  });

  it('group from a diagnosis', async () => {
    const { agent, id } = await adviser();
    const [d1] = await t.db.insert(diagnoses).values({ categoryAr: 'دراسي', titleAr: 'صعوبات في الرياضيات' }).returning();
    const [d2] = await t.db.insert(diagnoses).values({ categoryAr: 'نفسي', titleAr: 'قلق الامتحان' }).returning();
    const a = await addStudent(id, 'أحمد');
    const b = await addStudent(id, 'بلال');

    const interview = async (studentId: number, diagnosisId: number, at: string) => {
      const iv = await agent.post('/api/interviews').send({ studentId, diagnosisId });
      await agent.post(`/api/interviews/${iv.body.id}/conduct`).send({ conductedAt: at, outcome: 'CONTINUE' });
    };
    await interview(a, d1!.id, '2025-10-05T09:00:00.000Z');
    // b had d1 first, then d2 more recently: only the latest counts.
    await interview(b, d1!.id, '2025-10-05T09:00:00.000Z');
    await interview(b, d2!.id, '2025-11-05T09:00:00.000Z');

    const res = await agent.post('/api/groups').send({ nameAr: 'دعم الرياضيات', source: 'DIAGNOSIS', diagnosisId: d1!.id });
    expect(res.status).toBe(201);
    expect(memberIds((await agent.get(`/api/groups/${res.body.id}`)).body)).toEqual([a]);
  });

  it('session records attendance per member', async () => {
    const { agent, id } = await adviser();
    const a = await addStudent(id, 'أحمد');
    const b = await addStudent(id, 'بلال');
    const g = await agent.post('/api/groups').send({ nameAr: 'فوج', source: 'LIST', studentIds: [a, b] });

    const session = await agent.post(`/api/groups/${g.body.id}/sessions`).send({});
    expect(session.status).toBe(201);
    expect(session.body).toMatchObject({ kind: 'GROUP', groupId: g.body.id });
    await agent.post(`/api/interviews/${session.body.id}/conduct`).send({
      outcome: 'CONTINUE',
      attendance: [
        { studentId: a, present: true },
        { studentId: b, present: false },
      ],
    });

    const group = await agent.get(`/api/groups/${g.body.id}`);
    expect(group.body.sessions).toHaveLength(1);
    expect(group.body.sessions[0].attendance).toEqual(
      expect.arrayContaining([
        { studentId: a, present: true },
        { studentId: b, present: false },
      ]),
    );

    const replaced = await agent.put(`/api/groups/${g.body.id}/members`).send({ studentIds: [b] });
    expect(memberIds(replaced.body)).toEqual([b]);
  });

  it('two rules of one source make two groups (bug 3); the same rule twice reuses the group', async () => {
    const { id } = await adviser();
    const a = await addStudent(id, 'أحمد');
    const b = await addStudent(id, 'بلال');
    const scope = { adviserId: id, yearId, readOnly: false };
    const svc = t.app.get(GroupsService);

    const g1 = await svc.upsertForRule(t.db, scope, { sourceRef: 'PAST_SCHOOLING', ruleKey: 'WEAK_MATH', nameAr: 'رياضيات', studentIds: [a] });
    const g2 = await svc.upsertForRule(t.db, scope, { sourceRef: 'PAST_SCHOOLING', ruleKey: 'WEAK_AR', nameAr: 'عربية', studentIds: [b] });
    expect(g1).not.toBe(g2);

    const again = await svc.upsertForRule(t.db, scope, { sourceRef: 'PAST_SCHOOLING', ruleKey: 'WEAK_MATH', nameAr: 'رياضيات', studentIds: [a, b] });
    expect(again).toBe(g1);
    const detail = await svc.get(scope, g1);
    expect(detail.members.map((m) => m.studentId).sort((x, y) => x - y)).toEqual([a, b].sort((x, y) => x - y));
  });

  it('owner isolation', async () => {
    const one = await adviser();
    const two = await adviser();
    const a = await addStudent(one.id, 'أحمد');
    const g = await one.agent.post('/api/groups').send({ nameAr: 'فوج', source: 'LIST', studentIds: [a] });
    expect((await two.agent.get(`/api/groups/${g.body.id}`)).status).toBe(404);
    // Another adviser's student cannot be added.
    const foreign = await two.agent.post('/api/groups').send({ nameAr: 'x', source: 'LIST', studentIds: [a] });
    expect(foreign.status).toBe(404);
    expect((await two.agent.get('/api/groups')).body).toEqual([]);
  });
});
