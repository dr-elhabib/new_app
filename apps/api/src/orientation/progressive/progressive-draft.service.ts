import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  calculateProgressiveOrientation,
  ErrorCode,
  type OrientationStation,
  type ProgressiveFinalizeInput,
  type ProgressiveNoteUpsertInput,
  type ProgressiveNoteView,
  type ProgressiveReopenInput,
  type ProgressiveWorkspaceResponse,
  Term,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { AnalysisCompletionsRepository } from '../../analyses/analysis-completions.repository';
import { AnalysisCardsService } from '../../analyses/cards/analysis-cards.service';
import { AppEvents } from '../../common/events.service';
import { DomainEvent } from '../../common/events.types';
import type { Executor } from '../../db/client';
import { UnitOfWork } from '../../db/unit-of-work';
import { ProgressiveHandledService } from './progressive-handled.service';
import { ProgressiveInputsService } from './progressive-inputs.service';
import { type ProgressiveDraftRow, ProgressiveRepository } from './progressive.repository';
import { ProgressiveService } from './progressive.service';

const STATION_TERM: Record<OrientationStation, Term> = { T1: Term.T1, T1T2: Term.T2 };

@Injectable()
export class ProgressiveDraftService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: ProgressiveRepository,
    private readonly inputs: ProgressiveInputsService,
    private readonly workspace: ProgressiveService,
    private readonly handled: ProgressiveHandledService,
    private readonly completions: AnalysisCompletionsRepository,
    private readonly cards: AnalysisCardsService,
    private readonly events: AppEvents,
  ) {}

  async upsertNote(
    scope: OwnerScope,
    input: ProgressiveNoteUpsertInput,
  ): Promise<{ version: number; notes: ProgressiveNoteView[] }> {
    return this.uow.execute(async (tx) => {
      const draft = await this.workingDraft(tx, scope, input.station, input.version);
      if (!draft.result.students.some((s) => s.studentId === input.studentId)) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'studentId' });
      }
      await this.repo.upsertNote(tx, draft.id, input.studentId, input.noteAr);
      const updated = await this.repo.updateDraftIfVersion(tx, scope, draft.id, draft.version, {});
      if (!updated) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
      const notes = await this.repo.listNotes(tx, draft.id);
      return { version: updated.version, notes };
    });
  }

  async finalize(
    scope: OwnerScope,
    input: ProgressiveFinalizeInput,
  ): Promise<ProgressiveWorkspaceResponse> {
    const live = await this.inputs.load(this.repo.executor, scope, input.station);
    if (!live.input) {
      throw new AppError(ErrorCode.CONFLICT, { field: 'readiness' });
    }
    const freshInput = live.input;

    await this.uow.execute(async (tx) => {
      const draft = await this.workingDraft(tx, scope, input.station, input.version);
      const result = calculateProgressiveOrientation(freshInput);
      const pairs = result.findings
        .filter((f) => f.target.kind === 'STUDENT')
        .map((f) => ({ studentId: Number(f.target.id), diagnosisId: f.diagnosis.id }));

      const [notes, handledMap] = await Promise.all([
        this.repo.listNotes(tx, draft.id),
        this.handled.compute(tx, scope, {
          since: draft.generatedAt,
          pairs,
        }),
      ]);

      const finalizedAt = new Date();
      const updated = await this.repo.updateDraftIfVersion(tx, scope, draft.id, draft.version, {
        status: 'FINAL',
        inputsVersion: live.inputsVersion,
        finalizedAt,
        inputs: freshInput,
        result,
      });
      if (!updated) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });

      await this.repo.insertHistory(tx, scope, input.station, {
        draftId: draft.id,
        version: updated.version,
        generatedAt: draft.generatedAt,
        finalizedAt,
        inputs: freshInput,
        result,
        notes,
        handled: handledMap,
      });

      await this.completions.upsertCompletion(
        tx,
        scope,
        AnalysisCode.PROGRESSIVE_ORIENTATION,
        STATION_TERM[input.station],
      );
    });

    await this.cards.compute(scope);
    await this.events.emitDomain(DomainEvent.ANALYSIS_SAVED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      analysisCode: AnalysisCode.PROGRESSIVE_ORIENTATION,
      term: STATION_TERM[input.station],
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/orientation/progressive',
    });
    return this.workspace.getWorkspace(scope, input.station);
  }

  async reopen(
    scope: OwnerScope,
    input: ProgressiveReopenInput,
  ): Promise<ProgressiveWorkspaceResponse> {
    await this.uow.execute(async (tx) => {
      const draft = await this.repo.findDraft(tx, scope, input.station);
      if (!draft) throw new AppError(ErrorCode.NOT_FOUND, { field: 'station' });
      if (draft.status !== 'FINAL') throw new AppError(ErrorCode.CONFLICT, { field: 'status' });
      if (draft.version !== input.version) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
      const updated = await this.repo.updateDraftIfVersion(tx, scope, draft.id, draft.version, {
        status: 'DRAFT',
        finalizedAt: null,
      });
      if (!updated) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
    });
    return this.workspace.getWorkspace(scope, input.station);
  }

  private async workingDraft(
    executor: Executor,
    scope: OwnerScope,
    station: OrientationStation,
    expectedVersion: number,
  ): Promise<ProgressiveDraftRow> {
    const draft = await this.repo.findDraft(executor, scope, station);
    if (!draft) throw new AppError(ErrorCode.NOT_FOUND, { field: 'station' });
    if (draft.status !== 'DRAFT') throw new AppError(ErrorCode.CONFLICT, { field: 'status' });
    if (draft.version !== expectedVersion) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
    return draft;
  }
}
