import { Inject, Injectable } from '@nestjs/common';
import type { AnalysisCode, Term } from '@oriachad/shared';
import { and, eq } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { analysisCompletions } from '../db/schema/index';

@Injectable()
export class AnalysisCompletionsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async upsertCompletion(
    executor: Executor = this.db,
    scope: OwnerScope,
    analysisCode: AnalysisCode,
    term: Term | null = null,
  ): Promise<void> {
    const now = new Date();
    await executor
      .insert(analysisCompletions)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        analysisCode,
        term,
        completedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          analysisCompletions.adviserId,
          analysisCompletions.schoolYearId,
          analysisCompletions.analysisCode,
          analysisCompletions.term,
        ],
        set: { completedAt: now },
      });
  }

  async isCompleted(
    executor: Executor = this.db,
    scope: OwnerScope,
    analysisCode: AnalysisCode,
    term?: Term,
  ): Promise<boolean> {
    const conditions = [
      eq(analysisCompletions.adviserId, scope.adviserId),
      eq(analysisCompletions.schoolYearId, scope.yearId),
      eq(analysisCompletions.analysisCode, analysisCode),
    ];
    if (term) {
      conditions.push(eq(analysisCompletions.term, term));
    }
    const [row] = await executor
      .select({ id: analysisCompletions.id })
      .from(analysisCompletions)
      .where(and(...conditions))
      .limit(1);
    return Boolean(row);
  }
}
