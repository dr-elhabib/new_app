import { z } from 'zod';
import type { Analysis } from '../../src/runs/registry';
import { notifications } from '../../src/db/schema/index';

export interface Deferred<T> {
  promise: Promise<T>;
  resolve(val: T): void;
  reject(err: Error): void;
}

export function createDeferred<T>(): Deferred<T> {
  let resolve!: (val: T) => void;
  let reject!: (err: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export let slowDeferred = createDeferred<void>();

export function resetSlowDeferred(): void {
  slowDeferred = createDeferred<void>();
}

export const testOkAnalysis: Analysis<{ text?: string }, { echo: unknown }> = {
  code: 'TEST_OK',
  inputSchema: z.object({ text: z.string().optional() }).passthrough(),
  async run(ctx) {
    await ctx.reportProgress(50);
    return {
      results: { echo: ctx.inputs },
      warnings: [{ code: 'W1' }],
    };
  },
};

export const testSlowAnalysis: Analysis = {
  code: 'TEST_SLOW',
  inputSchema: z.any(),
  async run() {
    await slowDeferred.promise;
    return {
      results: { slow: 'done' },
      warnings: [],
    };
  },
};

export const testFailAnalysis: Analysis = {
  code: 'TEST_FAIL',
  inputSchema: z.any(),
  async run(ctx) {
    // Write a notification inside the transaction using ctx.tx to prove transactional rollback
    await ctx.tx.insert(notifications).values({
      userId: ctx.scope.adviserId,
      kind: 'SHOULD_BE_ROLLED_BACK',
      payload: { test: true },
    });

    throw new Error('Analysis computation failed intentionally');
  },
};
