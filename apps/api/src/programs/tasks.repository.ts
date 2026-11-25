import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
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

  async listCardSteps(executor: Executor = this.db, technicalCardId: number) {
    return executor
      .select()
      .from(technicalCardSteps)
      .where(eq(technicalCardSteps.technicalCardId, technicalCardId))
      .orderBy(technicalCardSteps.position);
  }

  async listSnapshotsByProgramItems(
    executor: Executor = this.db,
    programItemIds: number[],
  ): Promise<SnapshotRow[]> {
    if (programItemIds.length === 0) return [];
    return executor
      .select()
      .from(taskStepSnapshots)
      .where(inArray(taskStepSnapshots.programItemId, programItemIds))
      .orderBy(taskStepSnapshots.programItemId, taskStepSnapshots.position);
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
    await executor
      .update(taskStepSnapshots)
      .set({ ...values, suggestedDone: false })
      .where(eq(taskStepSnapshots.id, stepId));
  }

  async undoStepDone(
    executor: Executor = this.db,
    programItemId: number,
    position: number,
  ): Promise<SnapshotRow | null> {
    const [row] = await executor
      .update(taskStepSnapshots)
      .set({
        doneOn: null,
        note: null,
        attachmentFileId: null,
        completionMode: 'MANUAL',
        autoSourceRef: null,
        suggestedDone: false,
      })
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

  async listInProgressWithPendingSteps(
    executor: Executor = this.db,
    adviserId: number,
    schoolYearId: number,
  ): Promise<number[]> {
    const rows = await executor
      .selectDistinct({ id: programItems.id })
      .from(programItems)
      .innerJoin(taskStepSnapshots, eq(taskStepSnapshots.programItemId, programItems.id))
      .where(
        and(
          eq(programItems.adviserId, adviserId),
          eq(programItems.schoolYearId, schoolYearId),
          eq(programItems.status, 'IN_PROGRESS'),
          isNull(programItems.archivedAt),
          isNull(taskStepSnapshots.doneOn),
        ),
      );
    return rows.map((r) => r.id);
  }

  async markStepAutoDone(
    executor: Executor = this.db,
    stepId: number,
    doneOn: string,
    sourceRef: string,
  ): Promise<boolean> {
    const updated = await executor
      .update(taskStepSnapshots)
      .set({
        doneOn,
        completionMode: 'AUTO',
        autoSourceRef: sourceRef,
        suggestedDone: false,
      })
      .where(and(eq(taskStepSnapshots.id, stepId), isNull(taskStepSnapshots.doneOn)))
      .returning();
    return updated.length > 0;
  }

  async clearAutoStepDone(executor: Executor = this.db, stepId: number): Promise<boolean> {
    const updated = await executor
      .update(taskStepSnapshots)
      .set({
        doneOn: null,
        completionMode: 'MANUAL',
        autoSourceRef: null,
        suggestedDone: false,
      })
      .where(and(eq(taskStepSnapshots.id, stepId), eq(taskStepSnapshots.completionMode, 'AUTO')))
      .returning();
    return updated.length > 0;
  }

  async clearAutoStepsDone(executor: Executor = this.db, stepIds: number[]): Promise<void> {
    if (stepIds.length === 0) return;
    await executor
      .update(taskStepSnapshots)
      .set({
        doneOn: null,
        completionMode: 'MANUAL',
        autoSourceRef: null,
        suggestedDone: false,
      })
      .where(and(inArray(taskStepSnapshots.id, stepIds), eq(taskStepSnapshots.completionMode, 'AUTO')));
  }

  async markStepSuggestedDone(executor: Executor = this.db, stepIds: number[]): Promise<void> {
    if (stepIds.length === 0) return;
    await executor
      .update(taskStepSnapshots)
      .set({ suggestedDone: true })
      .where(and(inArray(taskStepSnapshots.id, stepIds), isNull(taskStepSnapshots.doneOn)));
  }

  async listInProgressAutoCheckSteps(
    executor: Executor = this.db,
    adviserId: number,
    schoolYearId: number,
  ): Promise<SnapshotRow[]> {
    return executor
      .select({
        id: taskStepSnapshots.id,
        programItemId: taskStepSnapshots.programItemId,
        position: taskStepSnapshots.position,
        titleAr: taskStepSnapshots.titleAr,
        kind: taskStepSnapshots.kind,
        target: taskStepSnapshots.target,
        dependsOnPositions: taskStepSnapshots.dependsOnPositions,
        doneOn: taskStepSnapshots.doneOn,
        note: taskStepSnapshots.note,
        attachmentFileId: taskStepSnapshots.attachmentFileId,
        completionMode: taskStepSnapshots.completionMode,
        autoSourceRef: taskStepSnapshots.autoSourceRef,
        suggestedDone: taskStepSnapshots.suggestedDone,
      })
      .from(taskStepSnapshots)
      .innerJoin(programItems, eq(programItems.id, taskStepSnapshots.programItemId))
      .where(
        and(
          eq(programItems.adviserId, adviserId),
          eq(programItems.schoolYearId, schoolYearId),
          eq(programItems.status, 'IN_PROGRESS'),
          isNull(programItems.archivedAt),
          eq(taskStepSnapshots.kind, 'CHECK'),
          eq(taskStepSnapshots.completionMode, 'AUTO'),
          isNotNull(taskStepSnapshots.doneOn),
        ),
      );
  }
}
