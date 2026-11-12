import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import PgBoss from 'pg-boss';
import { loadEnv } from '../config/env';

export interface EnqueueOptions {
  singletonKey?: string;
  retryLimit?: number;
  retryDelay?: number;
}

export interface RegisterOptions {
  teamSize?: number;
}

@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly env = loadEnv();
  private boss: PgBoss | null = null;

  constructor() {
    if (this.env.JOBS_ENABLED && this.env.DATABASE_URL) {
      this.boss = new PgBoss({
        connectionString: this.env.DATABASE_URL,
        schema: 'pgboss',
      });
    }
  }

  async onModuleInit(): Promise<void> {
    if (this.boss) {
      await this.boss.start();
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.boss) {
      await this.boss.stop({ graceful: true });
    }
  }

  getBoss(): PgBoss | null {
    return this.boss;
  }

  /**
   * Register a worker for a queue. In pg-boss 10, the worker callback receives an array.
   */
  async register<T>(
    queue: string,
    handler: (data: T) => Promise<void>,
    opts?: RegisterOptions,
  ): Promise<void> {
    if (!this.boss) return;
    await this.boss.createQueue(queue);
    await this.boss.work(queue, { batchSize: opts?.teamSize ?? 1 }, async (jobs) => {
      const first = jobs[0];
      if (first) {
        await handler(first.data as T);
      }
    });
  }

  /**
   * Enqueue a job to be processed by workers.
   */
  async enqueue<T>(queue: string, data: T, opts?: EnqueueOptions): Promise<string> {
    if (!this.boss) return randomUUID();
    const id = await this.boss.send(queue, data as object, {
      singletonKey: opts?.singletonKey,
      retryLimit: opts?.retryLimit,
      retryDelay: opts?.retryDelay,
    });
    return id ?? randomUUID();
  }

  /**
   * Schedule a recurring cron job.
   */
  async schedule(queue: string, cron: string, data?: object): Promise<void> {
    if (!this.boss) return;
    await this.boss.schedule(queue, cron, data ?? {});
  }
}

