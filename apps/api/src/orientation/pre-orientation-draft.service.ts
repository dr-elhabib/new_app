import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  calculatePreOrientation,
  ErrorCode,
  type OrientationStation,
  type PreOrientationFinalizeInput,
  type PreOrientationOverrideUpsertInput,
  type PreOrientationOverridesResponse,
  type PreOrientationReopenInput,
  type PreOrientationWorkspaceResponse,
  Term,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { AnalysisCompletionsRepository } from '../analyses/analysis-completions.repository';
import { AnalysisCardsService } from '../analyses/cards/analysis-cards.service';
import { AppEvents } from '../common/events.service';
import { DomainEvent } from '../common/events.types';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { type DraftRow, PreOrientationRepository } from './pre-orientation.repository';
import { PreOrientationService, toEngineOverrides, toOverrideView } from './pre-orientation.service';

/** ف1 completes the T1 step, ف2 (T1+T2) the T2 step (spec §7.8). */
const STATION_TERM: Record<OrientationStation, Term> = { T1: Term.T1, T1T2: Term.T2 };

/** Changes to a working draft: overrides, finalize and reopen, all guarded by the draft `version`. */
@Injectable()
export class PreOrientationDraftService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: PreOrientationRepository,
    private readonly workspace: PreOrientationService,
    private readonly completions: AnalysisCompletionsRepository,
    private readonly cards: AnalysisCardsService,
    private readonly events: AppEvents,
  ) {}

  /** Stores one override row; the draft JSON is never rewritten (spec §7.7). */
  upsertOverride(scope: OwnerScope, input: PreOrientationOverrideUpsertInput): Promise<PreOrientationOverridesResponse> {
    return this.uow.execute(async (tx) => {
      const draft = await this.workingDraft(tx, scope, input.station, input.version);
      if (!draft.inputs.students.some((s) => s.id === input.studentId)) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'studentId' });
      }
      if (input.optionId !== null && !draft.inputs.options.some((o) => o.id === input.optionId)) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'optionId' });
      }
      await this.repo.upsertOverride(tx, draft.id, {
        studentId: input.studentId,
        phase: input.phase,
        optionId: input.optionId,
        reasonAr: input.reasonAr,
      });
      return this.bump(tx, scope, draft);
    });
  }

  deleteOverride(scope: OwnerScope, overrideId: number, version: number): Promise<PreOrientationOverridesResponse> {
    return this.uow.execute(async (tx) => {
      const found = await this.repo.findOwnedOverride(tx, scope, overrideId);
      if (!found) throw new AppError(ErrorCode.NOT_FOUND, { field: 'overrideId' });
      const draft = this.assertWorking(found.draft, version);
      await this.repo.deleteOverride(tx, draft.id, found.overrideId);
      return this.bump(tx, scope, draft);
    });
  }

  /**
   * Recomputes on the server from the frozen inputs and current overrides, freezes the result,
   * appends it to the history, completes the STREAM_FIT step, then refreshes the analysis cards.
   */
  async finalize(scope: OwnerScope, input: PreOrientationFinalizeInput): Promise<PreOrientationWorkspaceResponse> {
    await this.uow.execute(async (tx) => {
      const draft = await this.workingDraft(tx, scope, input.station, input.version);
      const overrides = await this.repo.listOverrides(tx, draft.id);
      const inputs = { ...draft.inputs, overrides: toEngineOverrides(overrides) };
      const result = calculatePreOrientation(inputs);
      const finalizedAt = new Date();
      const updated = await this.repo.updateDraftIfVersion(tx, scope, draft.id, draft.version, {
        status: 'FINAL',
        finalizedAt,
        result,
      });
      if (!updated) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
      await this.repo.insertHistory(tx, scope, input.station, {
        draftId: draft.id,
        version: updated.version,
        generatedAt: draft.generatedAt,
        finalizedAt,
        inputs,
        result,
      });
      await this.completions.upsertCompletion(tx, scope, AnalysisCode.STREAM_FIT, STATION_TERM[input.station]);
    });
    await this.cards.compute(scope);
    await this.events.emitDomain(DomainEvent.ANALYSIS_SAVED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      analysisCode: AnalysisCode.STREAM_FIT,
      term: STATION_TERM[input.station],
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/orientation/pre',
    });
    return this.workspace.getWorkspace(scope, input.station);
  }

  /** Back to DRAFT; the history keeps the finalized copy, which every consumer still reads. */
  async reopen(scope: OwnerScope, input: PreOrientationReopenInput): Promise<PreOrientationWorkspaceResponse> {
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

  private async workingDraft(tx: Executor, scope: OwnerScope, station: OrientationStation, version: number): Promise<DraftRow> {
    const draft = await this.repo.findDraft(tx, scope, station);
    if (!draft) throw new AppError(ErrorCode.NOT_FOUND, { field: 'station' });
    return this.assertWorking(draft, version);
  }

  /** Only a DRAFT the client saw at `version` may change: a finalized or newer draft is a 409. */
  private assertWorking(draft: DraftRow, version: number): DraftRow {
    if (draft.status !== 'DRAFT') throw new AppError(ErrorCode.CONFLICT, { field: 'status' });
    if (draft.version !== version) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
    return draft;
  }

  private async bump(tx: Executor, scope: OwnerScope, draft: DraftRow): Promise<PreOrientationOverridesResponse> {
    const updated = await this.repo.updateDraftIfVersion(tx, scope, draft.id, draft.version, {});
    if (!updated) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
    const overrides = await this.repo.listOverrides(tx, draft.id);
    return { draftVersion: updated.version, overrides: overrides.map(toOverrideView) };
  }
}
