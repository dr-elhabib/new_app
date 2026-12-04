import type {
  CardSnapshotResponse,
  ClassDesiresResponse,
  ClassRow,
  PreOrientationOverridesResponse,
  PreOrientationSettingsView,
  PreOrientationWorkspaceResponse,
} from '@oriachad/shared';
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  analysisCompletions,
  analysisRules,
  diagnoses,
  orientationDraftHistory,
  orientationOptions,
  streamProfiles,
  streamProfileSubjects,
} from '../src/db/schema/index';
import { seedCurriculum } from '../src/db/seeds/curriculum';
import { createTestApp, type TestApp } from './support/app';
import { STREAM_ID } from './support/db';
import { seedGoldenStudents } from './support/golden';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

/** The pre-orientation workspace API (spec §7): readiness, settings, drafts, overrides, finalize, reopen. */
describe('pre-orientation workspace', () => {
  let t: TestApp;
  let establishmentId: number;
  let optionST: number;
  let optionL: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    await seedCurriculum(t.db);
    establishmentId = await createEstablishment(t.db, 'متوسطة الاختبار', 'MIDDLE');
    await createCurrentYear(t);
    const [st, l] = await t.db
      .insert(orientationOptions)
      .values([
        { levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', targetStreamId: STREAM_ID['ST']!, nameAr: 'جذع مشترك علوم وتكنولوجيا', orderIndex: 1 },
        { levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', targetStreamId: STREAM_ID['L']!, nameAr: 'جذع مشترك آداب', orderIndex: 2 },
      ])
      .returning();
    optionST = st!.id;
    optionL = l!.id;
  });

  const send = (agent: Agent, method: 'get' | 'put' | 'post' | 'delete', url: string, body?: object) => {
    const req = agent[method](url).set('x-oriachad', '1');
    return body ? req.send(body) : req;
  };

  async function adviser(): Promise<{ agent: Agent; id: number }> {
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId });
    const agent = await loginAgent(t, user.email, password);
    await seedGoldenStudents(t, agent);
    return { agent, id: user.id };
  }

  async function seedProfiles(): Promise<void> {
    await t.db.insert(streamProfiles).values([
      { optionId: optionST, defaultThreshold: '10' },
      { optionId: optionL, defaultThreshold: '10' },
    ]);
    await t.db.insert(streamProfileSubjects).values([
      { optionId: optionST, subjectCode: 'MATH', coefficient: 1 },
      { optionId: optionL, subjectCode: 'MATH', coefficient: 1 },
    ]);
  }

  async function saveSettings(agent: Agent, version?: number) {
    return send(agent, 'put', '/api/orientation/pre/settings', {
      body: {
        levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 20, maxRepeats: 3 } },
        targetStreams: {
          [String(optionST)]: { classes: 1, maxPerClass: 1, reservedSeats: 0 },
          [String(optionL)]: { classes: 1, maxPerClass: 30, reservedSeats: 0 },
        },
        enabledUnofferedOptionIds: [],
      },
      ...(version === undefined ? {} : { version }),
    });
  }

  /** T1 sheet for 4AM1: MATH marks and the official average of two golden students. */
  async function importT1(agent: Agent): Promise<void> {
    const upload = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach(
        'file',
        await makeXlsx([
          ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'المعدل'],
          ['أحمد بن زهرة', '2011-04-01', '7', '8.5'],
          ['سمير بلخير', '2011-04-02', '13', '12'],
        ]),
        't1.xlsx',
      );
    const commit = await send(agent, 'post', '/api/imports/GRADES/commit', {
      fileId: upload.body.id,
      options: { term: 'T1', classCode: '4AM1' },
    });
    expect(commit.status).toBe(200);
  }

  async function classIdOf(agent: Agent, code: string): Promise<number> {
    const res = await send(agent, 'get', '/api/classes');
    return (res.body as ClassRow[]).find((c) => c.code === code)!.id;
  }

  /** Both graded students wish ST first, then L. */
  async function saveWishes(agent: Agent): Promise<{ ahmed: number; samir: number }> {
    const classId = await classIdOf(agent, '4AM1');
    const desires = (await send(agent, 'get', `/api/orientation/desires?classId=${classId}`)).body as ClassDesiresResponse;
    const idOf = (name: string) => desires.students.find((s) => s.studentNameAr === name)!.studentId;
    const ahmed = idOf('أحمد بن زهرة');
    const samir = idOf('سمير بلخير');
    const wishes = [
      { rank: 1, optionId: optionST },
      { rank: 2, optionId: optionL },
    ];
    const res = await send(agent, 'put', `/api/orientation/desires/class/${classId}`, {
      items: [
        { studentId: ahmed, wishes },
        { studentId: samir, wishes },
      ],
    });
    expect(res.status).toBe(200);
    return { ahmed, samir };
  }

  async function ready(): Promise<{ agent: Agent; id: number; ahmed: number; samir: number }> {
    const a = await adviser();
    await seedProfiles();
    expect((await saveSettings(a.agent)).status).toBe(200);
    await importT1(a.agent);
    const ids = await saveWishes(a.agent);
    return { ...a, ...ids };
  }

  const workspace = async (agent: Agent, station = 'T1') =>
    (await send(agent, 'get', `/api/orientation/pre?station=${station}`)).body as PreOrientationWorkspaceResponse;
  const generate = (agent: Agent, body: object = { station: 'T1' }) => send(agent, 'post', '/api/orientation/pre/generate', body);
  const level = (ws: PreOrientationWorkspaceResponse, code: string) => ws.readiness.find((r) => r.code === code)?.level;

  it('reports blocking readiness and refuses to generate without profiles and settings', async () => {
    const { agent } = await adviser();
    const ws = await workspace(agent);
    expect(level(ws, 'MISSING_PROFILES')).toBe('BLOCKING');
    expect(level(ws, 'MISSING_SETTINGS')).toBe('BLOCKING');
    expect(ws.draft).toBeNull();
    expect(ws.settingsScope).toEqual({
      levels: [{ key: '4AM|', levelCode: '4AM', sourceStreamCode: null }],
      streamOptions: [
        { id: optionST, nameAr: 'جذع مشترك علوم وتكنولوجيا', levelCode: '4AM', sourceStreamCode: null },
        { id: optionL, nameAr: 'جذع مشترك آداب', levelCode: '4AM', sourceStreamCode: null },
      ],
    });
    expect((await generate(agent)).status).toBe(409);
  });

  it('opens with readiness only, then generates a draft idempotently', async () => {
    const { agent, samir } = await ready();
    const before = await workspace(agent);
    expect(before.readiness.some((r) => r.level === 'BLOCKING')).toBe(false);
    expect(level(before, 'MISSING_WISHES')).toBe('WARNING');
    expect(before.draft).toBeNull();

    const first = await generate(agent);
    expect(first.status).toBe(200);
    const ws = first.body as PreOrientationWorkspaceResponse;
    expect(ws.draft).toMatchObject({ status: 'DRAFT', version: 1, stale: false, lastFinalizedAt: null });
    expect(ws.draft!.result.statusCounts.total).toBe(30);
    const samirRow = ws.draft!.result.students.find((s) => s.studentId === samir)!;
    expect(samirRow).toMatchObject({ status: 'CANDIDATE', placementOutcome: 'PLACED', placedOptionId: optionST });

    const again = (await generate(agent)).body as PreOrientationWorkspaceResponse;
    expect(again.draft!.version).toBe(1);
    const forced = (await generate(agent, { station: 'T1', force: true })).body as PreOrientationWorkspaceResponse;
    expect(forced.draft!.version).toBe(2);
    expect((await generate(agent, { station: 'T1', force: true, version: 1 })).status).toBe(409);
  });

  it('marks the draft stale once its inputs change', async () => {
    const { agent } = await ready();
    await generate(agent);
    expect((await workspace(agent)).draft!.stale).toBe(false);
    const classId = await classIdOf(agent, '4AM2');
    const desires = (await send(agent, 'get', `/api/orientation/desires?classId=${classId}`)).body as ClassDesiresResponse;
    await send(agent, 'put', `/api/orientation/desires/class/${classId}`, {
      items: [{ studentId: desires.students[0]!.studentId, wishes: [{ rank: 1, optionId: optionL }] }],
    });
    expect((await workspace(agent)).draft!.stale).toBe(true);
  });

  it('guards settings with their version', async () => {
    const { agent } = await adviser();
    expect((await saveSettings(agent, 1)).status).toBe(409);
    const created = await saveSettings(agent);
    expect((created.body as PreOrientationSettingsView).version).toBe(1);
    expect((await saveSettings(agent)).status).toBe(409);
    expect((await saveSettings(agent, 7)).status).toBe(409);
    const updated = await saveSettings(agent, 1);
    expect(updated.status).toBe(200);
    expect((updated.body as PreOrientationSettingsView).version).toBe(2);
  });

  it('stores overrides against the draft version and applies them to the result', async () => {
    const { agent, ahmed } = await ready();
    await generate(agent);
    const body = { station: 'T1', studentId: ahmed, phase: 'PLACEMENT', optionId: optionL, reasonAr: 'قرار مجلس القسم' };
    expect((await send(agent, 'put', '/api/orientation/pre/overrides', { ...body, version: 9 })).status).toBe(409);

    const put = await send(agent, 'put', '/api/orientation/pre/overrides', { ...body, version: 1 });
    expect(put.status).toBe(200);
    const saved = put.body as PreOrientationOverridesResponse;
    expect(saved.draftVersion).toBe(2);
    expect(saved.overrides).toHaveLength(1);

    const ws = await workspace(agent);
    expect(ws.draft!.inputs.overrides).toHaveLength(1);
    expect(ws.draft!.result.students.find((s) => s.studentId === ahmed)).toMatchObject({
      placedOptionId: optionL,
      placedByOverride: true,
    });

    const del = await send(agent, 'delete', `/api/orientation/pre/overrides/${saved.overrides[0]!.id}?version=2`);
    expect(del.status).toBe(200);
    expect(del.body as PreOrientationOverridesResponse).toEqual({ draftVersion: 3, overrides: [] });
  });

  it('finalizes into the history, completes the step, and reopens without losing it', async () => {
    const { agent, id, ahmed } = await ready();
    await generate(agent);
    expect((await send(agent, 'get', '/api/orientation/pre/minutes?station=T1')).status).toBe(409);
    expect((await send(agent, 'post', '/api/orientation/pre/finalize', { station: 'T1', version: 5 })).status).toBe(409);

    const fin = await send(agent, 'post', '/api/orientation/pre/finalize', { station: 'T1', version: 1 });
    expect(fin.status).toBe(200);
    const ws = fin.body as PreOrientationWorkspaceResponse;
    expect(ws.draft).toMatchObject({ status: 'FINAL', version: 2 });
    expect(ws.draft!.lastFinalizedAt).not.toBeNull();

    const history = await t.db.select().from(orientationDraftHistory).where(eq(orientationDraftHistory.adviserId, id));
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ station: 'T1', version: 2 });
    const completion = await t.db
      .select()
      .from(analysisCompletions)
      .where(and(eq(analysisCompletions.adviserId, id), eq(analysisCompletions.analysisCode, 'STREAM_FIT')));
    expect(completion.map((c) => c.term)).toEqual(['T1']);

    const cards = (await send(agent, 'get', '/api/analyses/cards')).body as CardSnapshotResponse;
    const estPart = cards.dataset!.establishment.parts.find((p) => p.key === 'ORIENTATION');
    expect(estPart?.data).toMatchObject({ kind: 'GROUP', stations: [{ station: 'T1', total: 30 }] });
    expect(cards.dataset!.students[ahmed]!.parts.some((p) => p.key === 'ORIENTATION')).toBe(true);

    expect((await generate(agent)).status).toBe(409);
    const override = { station: 'T1', studentId: ahmed, phase: 'STATUS', optionId: null, reasonAr: 'سبب', version: 2 };
    expect((await send(agent, 'put', '/api/orientation/pre/overrides', override)).status).toBe(409);

    const reopened = await send(agent, 'post', '/api/orientation/pre/reopen', { station: 'T1', version: 2 });
    expect(reopened.status).toBe(200);
    const after = reopened.body as PreOrientationWorkspaceResponse;
    expect(after.draft).toMatchObject({ status: 'DRAFT', version: 3, finalizedAt: null });
    expect(after.draft!.lastFinalizedAt).toBe(ws.draft!.lastFinalizedAt);
    expect(await t.db.select().from(orientationDraftHistory)).toHaveLength(1);

    const minutes = await send(agent, 'get', '/api/orientation/pre/minutes?station=T1')
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(minutes.status).toBe(200);
    expect(minutes.headers['content-type']).toContain('application/pdf');
    expect((minutes.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  });

  it('compares ف2 with the finalized ف1', async () => {
    const { agent } = await ready();
    await generate(agent);
    await send(agent, 'post', '/api/orientation/pre/finalize', { station: 'T1', version: 1 });
    const f2 = await workspace(agent, 'T1T2');
    expect(f2.draft).toBeNull();
    expect(f2.diffFromF1).toBeNull();
    expect(level(f2, 'NO_STATION_GRADES')).toBe('BLOCKING');
  });

  it('creates the proposed group and plans an interview from the finalized copy only', async () => {
    const [d] = await t.db.insert(diagnoses).values({ categoryAr: 'دراسي', titleAr: 'تعثر دراسي' }).returning();
    const [rule] = await t.db
      .insert(analysisRules)
      .values({
        analysis: 'STREAM_FIT',
        schoolType: 'ALL',
        target: 'STUDENT',
        combine: 'AND',
        conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }],
        diagnosisId: d!.id,
        proposeGroup: true,
      })
      .returning();
    const { agent, ahmed, samir } = await ready();
    const generated = (await generate(agent)).body as PreOrientationWorkspaceResponse;
    expect(generated.draft!.result.proposedGroups.map((g) => g.studentIds)).toEqual([[ahmed]]);

    const group = { station: 'T1', ruleId: rule!.id };
    expect((await send(agent, 'post', '/api/orientation/pre/groups', group)).status).toBe(404);
    await send(agent, 'post', '/api/orientation/pre/finalize', { station: 'T1', version: 1 });

    const created = await send(agent, 'post', '/api/orientation/pre/groups', group);
    expect(created.status).toBe(201);
    const again = await send(agent, 'post', '/api/orientation/pre/groups', group);
    expect(again.body.id).toBe(created.body.id);

    const interview = { station: 'T1', ruleId: rule!.id, studentId: ahmed, clientSubmissionId: randomUUID() };
    const first = await send(agent, 'post', '/api/orientation/pre/interviews', interview);
    expect(first.status).toBe(201);
    const retry = await send(agent, 'post', '/api/orientation/pre/interviews', interview);
    expect(retry.status).toBe(200);
    expect(retry.body.id).toBe(first.body.id);
    const unmatched = { ...interview, studentId: samir, clientSubmissionId: randomUUID() };
    expect((await send(agent, 'post', '/api/orientation/pre/interviews', unmatched)).status).toBe(404);

    const b = await adviser();
    expect((await send(b.agent, 'post', '/api/orientation/pre/groups', group)).status).toBe(404);
    expect((await send(b.agent, 'post', '/api/orientation/pre/interviews', { ...interview, clientSubmissionId: randomUUID() })).status).toBe(404);
  });

  it("adviser B can neither see nor change adviser A's draft", async () => {
    const a = await ready();
    await generate(a.agent);
    const put = await send(a.agent, 'put', '/api/orientation/pre/overrides', {
      station: 'T1',
      studentId: a.ahmed,
      phase: 'STATUS',
      optionId: null,
      reasonAr: 'سبب',
      version: 1,
    });
    const overrideId = (put.body as PreOrientationOverridesResponse).overrides[0]!.id;

    const b = await adviser();
    const ws = await workspace(b.agent);
    expect(ws.draft).toBeNull();
    expect(ws.overrides).toEqual([]);
    expect(ws.settings.version).toBe(0);
    expect((await send(b.agent, 'delete', `/api/orientation/pre/overrides/${overrideId}?version=2`)).status).toBe(404);
    expect((await send(b.agent, 'post', '/api/orientation/pre/finalize', { station: 'T1', version: 2 })).status).toBe(404);
    expect((await send(b.agent, 'post', '/api/orientation/pre/reopen', { station: 'T1', version: 2 })).status).toBe(404);
    expect((await send(b.agent, 'get', '/api/orientation/pre/minutes?station=T1')).status).toBe(409);
    expect(
      (
        await send(b.agent, 'put', '/api/orientation/pre/overrides', {
          station: 'T1',
          studentId: a.ahmed,
          phase: 'STATUS',
          optionId: null,
          reasonAr: 'سبب',
          version: 2,
        })
      ).status,
    ).toBe(404);
    expect((await workspace(a.agent)).draft!.version).toBe(2);
  });
});
