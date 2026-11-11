import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  NotificationKind,
  type RunStatus,
  type RunSummary,
  type RunWarning,
  type StoredRun,
  type Term,
  UsageEvent,
} from '@oriachad/shared';
import { and, desc, eq } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { runs } from '../db/schema/index';
import type { JobsService } from '../jobs/jobs.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { UsageService } from '../telemetry/usage.service';
import type { AnalysisRegistry } from './registry';
import { type RunContext } from './registry';

@Injectable()
export class RunsService implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly jobs: JobsService,
    private readonly notifications: NotificationsService,
    private readonly registry: AnalysisRegistry,
    private readonly usage?: UsageService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.jobs.register<{ runId: number }>('run.execute', async ({ runId }) => {
      await this.execute(runId);
    });
    await this.recoverInterrupted();
  }

  /**
   * Start an analysis run. Validates inputs, creates a QUEUED run row,
   * enforces single-active-run constraint (409 on collision), and enqueues execution.
   */
  async start(
    scope: OwnerScope,
    code: string,
    term: Term | null,
    inputs: unknown,
  ): Promise<{ runId: number }> {
    if (scope.readOnly) {
      throw new AppError(ErrorCode.YEAR_READ_ONLY);
    }

    const analysis = this.registry.get(code);
    const parsedInputs = analysis.inputSchema.parse(inputs);

    try {
      const [row] = await this.db
        .insert(runs)
        .values({
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          analysisCode: code,
          term: term ?? null,
          status: 'QUEUED',
          progress: 0,
          inputs: parsedInputs,
          warnings: [],
        })
        .returning();

      if (!row) {
        throw new Error('Failed to insert run');
      }

      await this.jobs.enqueue('run.execute', { runId: row.id });
      this.usage?.record(UsageEvent.RUN_STARTED, scope.adviserId, {
        code,
        term,
        runId: row.id,
      });
      return { runId: row.id };
    } catch (err: unknown) {
      const errorObj = err as { code?: string; message?: string } | null;
      if (
        errorObj?.code === '23505' ||
        errorObj?.message?.includes('runs_one_active') ||
        errorObj?.message?.includes('unique')
      ) {
        throw new AppError(ErrorCode.RUN_IN_PROGRESS);
      }
      throw err;
    }
  }

  /**
   * Execute a run worker job.
   */
  async execute(runId: number): Promise<void> {
    const [run] = await this.db.select().from(runs).where(eq(runs.id, runId)).limit(1);
    if (!run) return;

    // 1. Mark RUNNING outside the transaction
    await this.db
      .update(runs)
      .set({ status: 'RUNNING', startedAt: new Date() })
      .where(eq(runs.id, runId));

    const analysis = this.registry.get(run.analysisCode);

    let lastReport = 0;
    const reportProgress = async (pct: number) => {
      const now = Date.now();
      if (now - lastReport >= 1000) {
        lastReport = now;
        await this.db
          .update(runs)
          .set({ progress: Math.max(0, Math.min(100, Math.round(pct))) })
          .where(eq(runs.id, runId));
      }
    };

    const scope: OwnerScope = {
      adviserId: run.adviserId,
      yearId: run.schoolYearId,
      readOnly: false,
    };

    const ctx: RunContext<unknown> = {
      runId: run.id,
      scope,
      term: run.term as Term | null,
      inputs: run.inputs,
      tx: null as unknown as Database,
      reportProgress,
    };

    try {
      // 2. Open transaction for analysis calculation + results + success notification
      await this.db.transaction(async (tx) => {
        ctx.tx = tx as Database;
        const { results, warnings } = await analysis.run(ctx);

        await tx
          .update(runs)
          .set({
            status: 'SUCCEEDED',
            progress: 100,
            results: results ?? {},
            warnings: warnings ?? [],
            finishedAt: new Date(),
          })
          .where(eq(runs.id, run.id));

        await this.notifications.notify(
          run.adviserId,
          NotificationKind.RUN_SUCCEEDED,
          { runId: run.id, code: run.analysisCode },
          tx as Database,
        );
        this.usage?.record(UsageEvent.RUN_SUCCEEDED, run.adviserId, {
          code: run.analysisCode,
          runId: run.id,
        });
      });
    } catch (err: unknown) {
      // 3. On failure, transaction rolled back; record FAILED and notify RUN_FAILED
      const errorMessage = err instanceof Error ? err.message : String(err);
      await this.db
        .update(runs)
        .set({
          status: 'FAILED',
          error: errorMessage,
          finishedAt: new Date(),
        })
        .where(eq(runs.id, run.id));

      await this.notifications.notify(run.adviserId, NotificationKind.RUN_FAILED, {
        runId: run.id,
        code: run.analysisCode,
        error: errorMessage,
      });
      this.usage?.record(UsageEvent.RUN_FAILED, run.adviserId, {
        code: run.analysisCode,
        runId: run.id,
      });
    }
  }

  async list(
    scope: OwnerScope,
    filters?: { analysisCode?: string; term?: Term | null },
  ): Promise<RunSummary[]> {
    const conditions = [eq(runs.adviserId, scope.adviserId), eq(runs.schoolYearId, scope.yearId)];

    if (filters?.analysisCode) {
      conditions.push(eq(runs.analysisCode, filters.analysisCode));
    }
    if (filters?.term) {
      conditions.push(eq(runs.term, filters.term));
    }

    const rows = await this.db
      .select({
        id: runs.id,
        adviserId: runs.adviserId,
        schoolYearId: runs.schoolYearId,
        analysisCode: runs.analysisCode,
        term: runs.term,
        status: runs.status,
        progress: runs.progress,
        inputs: runs.inputs,
        warnings: runs.warnings,
        error: runs.error,
        queuedAt: runs.queuedAt,
        startedAt: runs.startedAt,
        finishedAt: runs.finishedAt,
      })
      .from(runs)
      .where(and(...conditions))
      .orderBy(desc(runs.queuedAt));

    return rows.map((r) => ({
      ...r,
      term: r.term as Term | null,
      status: r.status as RunStatus,
      warnings: (r.warnings as RunWarning[]) ?? [],
      queuedAt: r.queuedAt.toISOString(),
      startedAt: r.startedAt ? r.startedAt.toISOString() : null,
      finishedAt: r.finishedAt ? r.finishedAt.toISOString() : null,
    }));
  }

  async get(scope: OwnerScope, id: number): Promise<StoredRun> {
    const [row] = await this.db.select().from(runs).where(eq(runs.id, id)).limit(1);
    if (!row || row.adviserId !== scope.adviserId) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    return {
      ...row,
      term: row.term as Term | null,
      status: row.status as RunStatus,
      warnings: (row.warnings as RunWarning[]) ?? [],
      queuedAt: row.queuedAt.toISOString(),
      startedAt: row.startedAt ? row.startedAt.toISOString() : null,
      finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    };
  }

  async markStale(scope: OwnerScope, term: Term): Promise<number> {
    const updated = await this.db
      .update(runs)
      .set({ status: 'STALE' })
      .where(
        and(
          eq(runs.adviserId, scope.adviserId),
          eq(runs.schoolYearId, scope.yearId),
          eq(runs.term, term),
          eq(runs.status, 'SUCCEEDED'),
        ),
      )
      .returning();

    return updated.length;
  }

  async recoverInterrupted(): Promise<number> {
    const running = await this.db
      .select({ id: runs.id })
      .from(runs)
      .where(eq(runs.status, 'RUNNING'));

    for (const r of running) {
      await this.db.update(runs).set({ status: 'QUEUED' }).where(eq(runs.id, r.id));
      await this.jobs.enqueue('run.execute', { runId: r.id });
    }

    return running.length;
  }
}
