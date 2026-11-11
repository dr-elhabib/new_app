import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JobsService } from '../src/jobs/jobs.service';
import { createTestApp, type TestApp } from './support/app';

describe('background jobs (pg-boss)', () => {
  let t: TestApp;
  let jobs: JobsService;

  beforeAll(async () => {
    t = await createTestApp();
    jobs = t.app.get(JobsService);
  });

  afterAll(async () => {
    await t.close();
  });

  it('runs a job enqueued before its handler registers', async () => {
    const queue = `test-queue-${randomUUID()}`;
    const payload = { message: 'hello from before register', timestamp: Date.now() };

    // Enqueue before worker registration
    const jobId = await jobs.enqueue(queue, payload);
    expect(jobId).toBeDefined();

    const received: Array<typeof payload> = [];

    // Register worker handler
    await jobs.register<typeof payload>(queue, async (data) => {
      received.push(data);
    });

    // Wait for worker to pick up and process the enqueued job
    const boss = jobs.getBoss();
    if (boss) {
      const start = Date.now();
      while (received.length === 0 && Date.now() - start < 10_000) {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      expect(received).toHaveLength(1);
      expect(received[0]?.message).toBe(payload.message);
    }
  });

  it('retries according to retryLimit and marks failed on persistent error', async () => {
    const queue = `test-fail-queue-${randomUUID()}`;
    const payload = { fail: true };
    let attempts = 0;

    const jobId = await jobs.enqueue(queue, payload, { retryLimit: 1, retryDelay: 1 });
    expect(jobId).toBeDefined();

    await jobs.register(queue, async () => {
      attempts++;
      throw new Error('deliberate worker error');
    });

    const boss = jobs.getBoss();
    if (boss) {
      const start = Date.now();
      let state = '';
      while (state !== 'failed' && Date.now() - start < 10_000) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        const job = await boss.getJobById(queue, jobId, { includeArchive: true });
        if (job) state = job.state;
      }

      expect(attempts).toBeGreaterThanOrEqual(1);
      expect(state).toBe('failed');
    }
  });
});
