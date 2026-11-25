import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  files,
  programItems,
  schoolYears,
  taskStepSnapshots,
  technicalCards,
  technicalCardSteps,
} from '../db/schema/index';

export type SnapshotRow = typeof taskStepSnapshots.$inferSelect;

@Injectable()
export class TasksRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async hasSnapshots(executor: Executor, programItemId: number): Promise<boolean> {
    const [existing] = await executor
      .select({ id: taskStepSnapshots.id })
      .from(taskStepSnapshots)
      .where(eq(taskStepSnapshots.programItemId, programItemId))
      .limit(1);
    return Boolean(existing);
  }

  async freezeStepsFromCard(
    executor: Executor,
    programItemId: number,
    technicalCardId: number,
  ): Promise<void> {
    const steps = await executor
      .select()
      .from(technicalCardSteps)
      .where(eq(technicalCardSteps.technicalCardId, technicalCardId));
    if (steps.length === 0) return;
    await executor.insert(taskStepSnapshots).values(
      steps.map((s) => ({
        programItemId,
        position: s.position,
        titleAr: s.titleAr,
        kind: s.kind,
        target: s.target,
        dependsOnPositions: s.dependsOnPositions,
      })),
    );
  }

  async updateProgramItem(
    executor: Executor,
    id: number,
    values: Partial<typeof programItems.$inferInsert>,
  ): Promise<void> {
    await executor
      .update(programItems)
      .set({ ...values, updatedAt: sql`now()` })
      .where(eq(programItems.id, id));
  }

  async listSnapshots(executor: Executor = this.db, programItemId: number): Promise<SnapshotRow[]> {
    return executor
      .select()
      .from(taskStepSnapshots)
      .where(eq(taskStepSnapshots.programItemId, programItemId))
      .orderBy(taskStepSnapshots.position);
  }

  async ownedFileExists(
    executor: Executor = this.db,
    fileId: number,
    adviserId: number,
  ): Promise<boolean> {
    const [file] = await executor
      .select({ id: files.id })
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.ownerUserId, adviserId)));
    return Boolean(file);
  }

  async markStepDone(
    executor: Executor = this.db,
    stepId: number,
    values: { doneOn: string; note: string | null; attachmentFileId: number | null },
  ): Promise<void> {
    await executor.update(taskStepSnapshots).set(values).where(eq(taskStepSnapshots.id, stepId));
  }

  async undoStepDone(
    executor: Executor = this.db,
    programItemId: number,
    position: number,
  ): Promise<SnapshotRow | null> {
    const [row] = await executor
      .update(taskStepSnapshots)
      .set({ doneOn: null, note: null, attachmentFileId: null })
      .where(
        and(
          eq(taskStepSnapshots.programItemId, programItemId),
          eq(taskStepSnapshots.position, position),
        ),
      )
      .returning();
    return row ?? null;
  }

  async getCardPermanentAndYearEnd(
    executor: Executor = this.db,
    technicalCardId: number,
    yearId: number,
  ): Promise<{ isPermanent: boolean; endsOn: string | null }> {
    const [[card], [year]] = await Promise.all([
      executor
        .select({ isPermanent: technicalCards.isPermanent })
        .from(technicalCards)
        .where(eq(technicalCards.id, technicalCardId)),
      executor
        .select({ endsOn: schoolYears.endsOn })
        .from(schoolYears)
        .where(eq(schoolYears.id, yearId)),
    ]);
    return {
      isPermanent: Boolean(card?.isPermanent),
      endsOn: year?.endsOn ?? null,
    };
  }

  async listPendingCheckSteps(
    executor: Executor = this.db,
    programItemId: number,
  ): Promise<Array<{ id: number; target: string | null }>> {
    return executor
      .select({ id: taskStepSnapshots.id, target: taskStepSnapshots.target })
      .from(taskStepSnapshots)
      .where(
        and(
          eq(taskStepSnapshots.programItemId, programItemId),
          eq(taskStepSnapshots.kind, 'CHECK'),
          isNull(taskStepSnapshots.doneOn),
        ),
      );
  }
}
