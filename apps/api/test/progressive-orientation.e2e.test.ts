import type {
  ClassDesiresResponse,
  ClassRow,
  PreOrientationWorkspaceResponse,
  ProgressiveWorkspaceResponse,
} from '@oriachad/shared';
import { AnalysisCode, Term } from '@oriachad/shared';
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  analysisCompletions,
  orientationDraftHistory,
  orientationOptions,
  streamProfiles,
  streamProfileSubjects,
} from '../src/db/schema/index';
import { seedAnalysisRules } from '../src/db/seeds/analysis-rules';
import { seedCurriculum } from '../src/db/seeds/curriculum';
import { createTestApp, type TestApp } from './support/app';
import { STREAM_ID } from './support/db';
import { seedGoldenStudents } from './support/golden';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('progressive orientation workspace', () => {
  let t: TestApp;
  let establishmentId: number;
  let optionST: number;
  let optionL: number;
  let currentYearId: number;
  let pastYearId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    await seedCurriculum(t.db);
    await seedAnalysisRules(t.db);
    establishmentId = await createEstablishment(t.db, 'متوسطة الاختبار', 'MIDDLE');
    const years = await createCurrentYear(t);
    pastYearId = years.pastId;
    currentYearId = years.currentId;

    const [st, l] = await t.db
      .insert(orientationOptions)
      .values([
        { levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', targetStreamId: STREAM_ID['ST']!, nameAr: 'جذع مشترك علوم وتكنولوجيا', orderIndex: 1 },
        { levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', targetStreamId: STREAM_ID['L']!, nameAr: 'جذع مشترك آداب', orderIndex: 2 },
      ])
      .returning();
    optionST = st!.id;
    optionL = l!.id;

    await t.db.insert(streamProfiles).values([
      { optionId: optionST, defaultThreshold: '10' },
      { optionId: optionL, defaultThreshold: '10' },
    ]);
    await t.db.insert(streamProfileSubjects).values([
      { optionId: optionST, subjectCode: 'MATH', coefficient: 1 },
      { optionId: optionL, subjectCode: 'MATH', coefficient: 1 },
    ]);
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

  async function setupPreOrientationStation(
    agent: Agent,
    station: 'T1' | 'T1T2',
    marksByStudent: Array<[string, number, number]>,
  ): Promise<{ classId: number; studentIds: number[] }> {
    if (station === 'T1') {
      await send(agent, 'put', '/api/orientation/pre/settings', {
        body: {
          levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 20, maxRepeats: 3 } },
          targetStreams: {
            [String(optionST)]: { classes: 1, maxPerClass: 1, reservedSeats: 0 },
            [String(optionL)]: { classes: 1, maxPerClass: 30, reservedSeats: 0 },
          },
          enabledUnofferedOptionIds: [],
        },
      });
    }

    const classes = (await send(agent, 'get', '/api/classes')).body as ClassRow[];
    const cls = classes.find((c) => c.code === '4AM1')!;
    const grid = (await send(agent, 'get', `/api/orientation/desires?classId=${cls.id}`)).body as ClassDesiresResponse;

    if (station === 'T1') {
      await send(agent, 'put', `/api/orientation/desires/class/${cls.id}`, {
        source: 'GRID',
        items: grid.students.map((s) => ({
          studentId: s.studentId,
          wishes: [{ rank: 1, optionId: optionST }, { rank: 2, optionId: optionL }],
        })),
      });
    }

    const term = station === 'T1' ? 'T1' : 'T2';
    const upload = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach(
        'file',
        await makeXlsx([
          ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'المعدل'],
          ...marksByStudent.map(([name, m, avg], idx) => [
            name,
            `2011-04-0${idx + 1}`,
            String(m),
            String(avg),
          ]),
        ]),
        `grades-${term}.xlsx`,
      );
    const fileId = (upload.body as { id: number }).id;
    const commit = await send(agent, 'post', '/api/imports/GRADES/commit', {
      fileId,
      options: { term, classCode: '4AM1' },
    });
    expect(commit.status, JSON.stringify(commit.body)).toBe(200);

    const gen = await send(agent, 'post', '/api/orientation/pre/generate', { station, force: true });
    expect(gen.status, JSON.stringify(gen.body)).toBe(200);
    const draft = (gen.body as PreOrientationWorkspaceResponse).draft!;
    const fin = await send(agent, 'post', '/api/orientation/pre/finalize', {
      station,
      version: draft.version,
    });
    expect(fin.status, JSON.stringify(fin.body)).toBe(200);

    return { classId: cls.id, studentIds: grid.students.map((s) => s.studentId) };
  }

  it('readiness blocks when grades are missing (independent of pre-orientation)', async () => {
    const { agent } = await adviser();

    const t1 = (await send(agent, 'get', '/api/orientation/progressive?station=T1')).body as ProgressiveWorkspaceResponse;
    expect(t1.readiness.find((r) => r.code === 'NO_GRADES')?.level).toBe('BLOCKING');

    const t2 = (await send(agent, 'get', '/api/orientation/progressive?station=T1T2')).body as ProgressiveWorkspaceResponse;
    expect(t2.readiness.find((r) => r.code === 'NO_GRADES')?.level).toBe('BLOCKING');
  });

  it('generates T1T2 comparing ف1 and ف2, is idempotent, detects stale wish change, and enforces 409 on stale version', async () => {
    const { agent, id: adviserId } = await adviser();
    const { classId, studentIds } = await setupPreOrientationStation(agent, 'T1', [
      ['أحمد بن زهرة', 14, 14],
      ['سمير بلخير', 12, 12],
    ]);
    await setupPreOrientationStation(agent, 'T1T2', [
      ['أحمد بن زهرة', 8, 11],
      ['سمير بلخير', 12, 12],
    ]);

    // Pre-orientation history rows carry generated_at
    const histRows = await t.db
      .select()
      .from(orientationDraftHistory)
      .where(eq(orientationDraftHistory.adviserId, adviserId));
    expect(histRows.length).toBe(2);
    expect(histRows.every((h) => h.generatedAt instanceof Date)).toBe(true);

    // Generate T1T2
    const gen1 = await send(agent, 'post', '/api/orientation/progressive/generate', { station: 'T1T2' });
    expect(gen1.status).toBe(201);
    const w1 = gen1.body as ProgressiveWorkspaceResponse;
    expect(w1.draft).not.toBeNull();
    expect(w1.draft!.result.students.some((s) => s.metrics.wishProfileDeltas[1] !== null)).toBe(true);

    // Idempotent generate
    const gen2 = await send(agent, 'post', '/api/orientation/progressive/generate', { station: 'T1T2' });
    expect(gen2.status).toBe(201);
    const w2 = gen2.body as ProgressiveWorkspaceResponse;
    expect(w2.draft!.id).toBe(w1.draft!.id);
    expect(w2.draft!.version).toBe(w1.draft!.version);

    // 409 on stale version for note & finalize
    const noteRes = await send(agent, 'put', '/api/orientation/progressive/notes', {
      station: 'T1T2',
      version: w1.draft!.version,
      studentId: studentIds[0]!,
      noteAr: 'ملاحظة أولى',
    });
    expect(noteRes.status).toBe(200);
    const nextVersion = (noteRes.body as { version: number }).version;

    const staleNote = await send(agent, 'put', '/api/orientation/progressive/notes', {
      station: 'T1T2',
      version: w1.draft!.version,
      studentId: studentIds[0]!,
      noteAr: 'ملاحظة متأخرة',
    });
    expect(staleNote.status).toBe(409);

    const staleFinalize = await send(agent, 'post', '/api/orientation/progressive/finalize', {
      station: 'T1T2',
      version: w1.draft!.version,
    });
    expect(staleFinalize.status).toBe(409);

    // A wish change after generate makes the draft stale; re-generate clears it
    await send(agent, 'put', `/api/orientation/desires/class/${classId}`, {
      source: 'ENTRY',
      items: [{ studentId: studentIds[0]!, wishes: [{ rank: 1, optionId: optionL }, { rank: 2, optionId: optionST }], reasonAr: 'تغيير' }],
    });
    const staleCheck = (await send(agent, 'get', '/api/orientation/progressive?station=T1T2')).body as ProgressiveWorkspaceResponse;
    expect(staleCheck.draft!.stale).toBe(true);

    const regen = await send(agent, 'post', '/api/orientation/progressive/generate', { station: 'T1T2', version: nextVersion });
    expect(regen.status).toBe(201);
    expect((regen.body as ProgressiveWorkspaceResponse).draft!.stale).toBe(false);
  });

  it('finalize completes OPEN_ANALYSIS for T1 and T2, freezes history, and reopen keeps history', async () => {
    const { agent, id: adviserId } = await adviser();
    await setupPreOrientationStation(agent, 'T1', [
      ['أحمد بن زهرة', 14, 14],
      ['سمير بلخير', 12, 12],
    ]);
    await setupPreOrientationStation(agent, 'T1T2', [
      ['أحمد بن زهرة', 8, 11],
      ['سمير بلخير', 12, 12],
    ]);

    // T1 generate & finalize -> completes T1
    const g1 = (await send(agent, 'post', '/api/orientation/progressive/generate', { station: 'T1' })).body as ProgressiveWorkspaceResponse;
    const f1 = await send(agent, 'post', '/api/orientation/progressive/finalize', { station: 'T1', version: g1.draft!.version });
    expect(f1.status).toBe(201);

    const c1 = await t.db
      .select()
      .from(analysisCompletions)
      .where(and(eq(analysisCompletions.adviserId, adviserId), eq(analysisCompletions.analysisCode, AnalysisCode.PROGRESSIVE_ORIENTATION), eq(analysisCompletions.term, Term.T1)));
    expect(c1).toHaveLength(1);

    // T1T2 generate & finalize -> completes T2
    const g2 = (await send(agent, 'post', '/api/orientation/progressive/generate', { station: 'T1T2' })).body as ProgressiveWorkspaceResponse;
    const f2 = await send(agent, 'post', '/api/orientation/progressive/finalize', { station: 'T1T2', version: g2.draft!.version });
    expect(f2.status).toBe(201);

    const c2 = await t.db
      .select()
      .from(analysisCompletions)
      .where(and(eq(analysisCompletions.adviserId, adviserId), eq(analysisCompletions.analysisCode, AnalysisCode.PROGRESSIVE_ORIENTATION), eq(analysisCompletions.term, Term.T2)));
    expect(c2).toHaveLength(1);

    // Reopen puts draft back to DRAFT while keeping lastFinalizedAt
    const reopen = await send(agent, 'post', '/api/orientation/progressive/reopen', {
      station: 'T1T2',
      version: (f2.body as ProgressiveWorkspaceResponse).draft!.version,
    });
    expect(reopen.status).toBe(201);
    const rw = reopen.body as ProgressiveWorkspaceResponse;
    expect(rw.draft!.status).toBe('DRAFT');
    expect(rw.draft!.lastFinalizedAt).not.toBeNull();
  });

  it('enforces cross-adviser isolation and previous year read-only', async () => {
    const a = await adviser();
    await setupPreOrientationStation(a.agent, 'T1', [['أحمد بن زهرة', 14, 14], ['سمير بلخير', 12, 12]]);
    await setupPreOrientationStation(a.agent, 'T1T2', [['أحمد بن زهرة', 8, 11], ['سمير بلخير', 12, 12]]);
    const genA = (await send(a.agent, 'post', '/api/orientation/progressive/generate', { station: 'T1T2' })).body as ProgressiveWorkspaceResponse;
    const finding = genA.draft!.result.findings.find((f) => f.target.kind === 'STUDENT')!;

    // Adviser B gets empty workspace and 404 on actions for A's findings
    const b = await adviser();
    const bWs = (await send(b.agent, 'get', '/api/orientation/progressive?station=T1T2')).body as ProgressiveWorkspaceResponse;
    expect(bWs.draft).toBeNull();

    const bAct = await send(b.agent, 'post', '/api/orientation/progressive/interviews', {
      station: 'T1T2',
      ruleId: finding.ruleId,
      studentId: Number(finding.target.id),
      clientSubmissionId: randomUUID(),
    });
    expect(bAct.status).toBe(404);

    // Previous year is read-only: GET 200, POST generate refused
    const getPast = await a.agent
      .get('/api/orientation/progressive?station=T1T2')
      .set('x-oriachad', '1')
      .set('x-school-year', String(pastYearId));
    expect(getPast.status).toBe(200);

    const postPast = await a.agent
      .post('/api/orientation/progressive/generate')
      .set('x-oriachad', '1')
      .set('x-school-year', String(pastYearId))
      .send({ station: 'T1T2' });
    expect(postPast.status).toBe(403);
    expect(currentYearId).toBeGreaterThan(0);
  });
});
