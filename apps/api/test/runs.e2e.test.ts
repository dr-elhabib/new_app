import { eq } from 'drizzle-orm';
import type supertest from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runs } from '../src/db/schema/index';
import { AnalysisRegistry } from '../src/runs/registry';
import { RunsService } from '../src/runs/runs.service';
import { createTestApp, type TestApp } from './support/app';
import { expectOwnerIsolation } from './support/isolation';
import {
  resetSlowDeferred,
  slowDeferred,
  testFailAnalysis,
  testOkAnalysis,
  testSlowAnalysis,
} from './support/test-analyses';
import { createCurrentYear, createUser, loginAgent } from './support/users';

async function waitForRun(
  agent: supertest.Agent,
  id: number,
  expectedStatus: string,
  timeoutMs = 5000,
) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await agent.get(`/api/runs/${id}`);
    if (res.status === 200 && res.body.status === expectedStatus) {
      return res.body;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  const finalRes = await agent.get(`/api/runs/${id}`);
  throw new Error(
    `Run ${id} did not reach ${expectedStatus} within ${timeoutMs}ms (current: ${finalRes.body?.status})`,
  );
}

describe('run store (transactional execution and one-active rule)', () => {
  let t: TestApp;
  let registry: AnalysisRegistry;
  let runsService: RunsService;

  beforeAll(async () => {
    t = await createTestApp();
    registry = t.app.get(AnalysisRegistry);
    runsService = t.app.get(RunsService);

    registry.register(testOkAnalysis);
    registry.register(testSlowAnalysis);
    registry.register(testFailAnalysis);
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    resetSlowDeferred();
  });

  it('start TEST_OK → eventually SUCCEEDED with results.echo and 1 warning, plus a RUN_SUCCEEDED notification', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const postRes = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({
        analysisCode: 'TEST_OK',
        term: 'T1',
        inputs: { text: 'hello' },
      });

    expect(postRes.status).toBe(202);
    const runId = postRes.body.runId;

    // Wait for worker execution to complete
    const finished = await waitForRun(agent, runId, 'SUCCEEDED');
    expect(finished.status).toBe('SUCCEEDED');
    expect(finished.results?.echo?.text).toBe('hello');
    expect(finished.warnings).toHaveLength(1);
    expect(finished.warnings[0].code).toBe('W1');

    // Check notification
    const notifs = await agent.get('/api/notifications');
    expect(notifs.status).toBe(200);
    const successNotif = notifs.body.find((n: any) => n.kind === 'RUN_SUCCEEDED');
    expect(successNotif).toBeDefined();
    expect(successNotif.payload.runId).toBe(runId);
  });

  it('second start while TEST_SLOW active → 409 RUN_IN_PROGRESS', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const first = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({ analysisCode: 'TEST_SLOW', term: 'T1', inputs: {} });
    expect(first.status).toBe(202);

    const second = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({ analysisCode: 'TEST_SLOW', term: 'T1', inputs: {} });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('RUN_IN_PROGRESS');

    // Unblock the slow worker
    slowDeferred.resolve();
  });

  it('same analysis, different term → allowed', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const first = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({ analysisCode: 'TEST_SLOW', term: 'T1', inputs: {} });
    expect(first.status).toBe(202);

    const second = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({ analysisCode: 'TEST_SLOW', term: 'T2', inputs: {} });
    expect(second.status).toBe(202);

    slowDeferred.resolve();
  });

  it('two term-less starts → second 409', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const first = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({ analysisCode: 'TEST_SLOW', inputs: {} });
    expect(first.status).toBe(202);

    const second = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({ analysisCode: 'TEST_SLOW', inputs: {} });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('RUN_IN_PROGRESS');

    slowDeferred.resolve();
  });

  it('TEST_FAIL → FAILED, and NO notification row written inside the analysis', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const res = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({ analysisCode: 'TEST_FAIL', term: 'T1', inputs: {} });
    expect(res.status).toBe(202);

    const finished = await waitForRun(agent, res.body.runId, 'FAILED');
    expect(finished.status).toBe('FAILED');
    expect(finished.error).toContain('failed intentionally');

    // Verify transactional rollback: SHOULD_BE_ROLLED_BACK notification must NOT exist
    const notifs = await agent.get('/api/notifications');
    const rolledBack = notifs.body.find((n: any) => n.kind === 'SHOULD_BE_ROLLED_BACK');
    expect(rolledBack).toBeUndefined();

    // But RUN_FAILED notification exists outside the transaction
    const failNotif = notifs.body.find((n: any) => n.kind === 'RUN_FAILED');
    expect(failNotif).toBeDefined();
  });

  it('markStale flips SUCCEEDED to STALE only for that term', async () => {
    const { currentId } = await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    // Complete run for T1
    const r1 = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({ analysisCode: 'TEST_OK', term: 'T1', inputs: {} });
    await waitForRun(agent, r1.body.runId, 'SUCCEEDED');

    // Complete run for T2
    const r2 = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .send({ analysisCode: 'TEST_OK', term: 'T2', inputs: {} });
    await waitForRun(agent, r2.body.runId, 'SUCCEEDED');

    // Mark T1 stale
    const staleCount = await runsService.markStale(
      { adviserId: user.id, yearId: currentId, readOnly: false },
      'T1',
    );
    expect(staleCount).toBe(1);

    const check1 = await agent.get(`/api/runs/${r1.body.runId}`);
    expect(check1.body.status).toBe('STALE');

    const check2 = await agent.get(`/api/runs/${r2.body.runId}`);
    expect(check2.body.status).toBe('SUCCEEDED');
  });

  it('recoverInterrupted requeues a RUNNING run and it completes', async () => {
    const { currentId } = await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    // Simulate an interrupted run directly in DB
    const [inserted] = await t.db
      .insert(runs)
      .values({
        adviserId: user.id,
        schoolYearId: currentId,
        analysisCode: 'TEST_OK',
        term: 'T3',
        status: 'RUNNING',
        inputs: { recovered: true },
        warnings: [],
      })
      .returning();
    if (!inserted) throw new Error('Run insert failed');

    // Call recoverInterrupted
    const recoveredCount = await runsService.recoverInterrupted();
    expect(recoveredCount).toBeGreaterThanOrEqual(1);

    // Run reaches SUCCEEDED
    const finished = await waitForRun(agent, inserted.id, 'SUCCEEDED');
    expect(finished.status).toBe('SUCCEEDED');
  });

  it('expectOwnerIsolation on GET /runs/:id', async () => {
    await expectOwnerIsolation(t, {
      async create(agent) {
        const res = await agent
          .post('/api/runs')
          .set('x-oriachad', '1')
          .send({ analysisCode: 'TEST_OK', term: 'T1', inputs: {} });
        return res.body.runId;
      },
      read(agent, id) {
        return agent.get(`/api/runs/${id}`);
      },
    });
  });

  it('read-only year → POST /runs 403 YEAR_READ_ONLY', async () => {
    const { pastId } = await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const res = await agent
      .post('/api/runs')
      .set('x-oriachad', '1')
      .set('x-school-year', String(pastId))
      .send({ analysisCode: 'TEST_OK', term: 'T1', inputs: {} });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('YEAR_READ_ONLY');
  });
});
