import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  calculateProgressiveOrientation,
  ErrorCode,
  type OrientationStation,
  type ProgressiveGenerateInput,
  type ProgressiveWorkspaceResponse,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { GroupsService } from '../../casework/groups.service';
import { UnitOfWork } from '../../db/unit-of-work';
import { ProgressiveHandledService } from './progressive-handled.service';
import { ProgressiveInputsService } from './progressive-inputs.service';
import { ProgressiveRepository } from './progressive.repository';

@Injectable()
export class ProgressiveService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: ProgressiveRepository,
    private readonly inputs: ProgressiveInputsService,
    private readonly handled: ProgressiveHandledService,
    private readonly groups: GroupsService,
  ) {}

  async getWorkspace(
    scope: OwnerScope,
    station: OrientationStation,
  ): Promise<ProgressiveWorkspaceResponse> {
    const exec = this.repo.executor;
    const [live, draft, latestHistory] = await Promise.all([
      this.inputs.load(exec, scope, station),
      this.repo.findDraft(exec, scope, station),
      this.repo.findLatestHistory(exec, scope, station),
    ]);

    if (!draft) {
      return {
        station,
        readiness: live.readiness,
        draft: null,
        notes: [],
        handled: {},
        rules: live.rules,
      };
    }

    const pairs = draft.result.findings
      .filter((f) => f.target.kind === 'STUDENT')
      .map((f) => ({ studentId: Number(f.target.id), diagnosisId: f.diagnosis.id }));

    const [notes, handledMap, handledLinks, createdGroups] = await Promise.all([
      this.repo.listNotes(exec, draft.id),
      this.handled.compute(exec, scope, {
        since: draft.generatedAt,
        pairs,
      }),
      this.handled.computeLinks(exec, scope, pairs),
      this.groups.findCreatedBySourceRef(
        scope,
        `${AnalysisCode.PROGRESSIVE_ORIENTATION}:${scope.yearId}:${station}`,
      ),
    ]);

    return {
      station,
      readiness: live.readiness,
      draft: {
        id: draft.id,
        status: draft.status,
        version: draft.version,
        inputsVersion: draft.inputsVersion.toISOString(),
        generatedAt: draft.generatedAt.toISOString(),
        finalizedAt: draft.finalizedAt ? draft.finalizedAt.toISOString() : null,
        stale: live.inputsVersion.getTime() > draft.inputsVersion.getTime(),
        lastFinalizedAt: latestHistory ? latestHistory.finalizedAt.toISOString() : null,
        result: draft.result,
      },
      notes,
      handled: handledMap,
      handledLinks,
      createdGroups,
      rules: live.rules,
    };
  }

  async generate(
    scope: OwnerScope,
    body: ProgressiveGenerateInput,
  ): Promise<ProgressiveWorkspaceResponse> {
    const live = await this.inputs.load(this.repo.executor, scope, body.station);
    const blocking = live.readiness.some((r) => r.level === 'BLOCKING');
    if (blocking || !live.input) {
      throw new AppError(ErrorCode.CONFLICT, { field: 'readiness' });
    }
    const freshInput = live.input;

    await this.uow.execute(async (tx) => {
      const draft = await this.repo.findDraft(tx, scope, body.station);
      if (draft?.status === 'FINAL') {
        throw new AppError(ErrorCode.CONFLICT, { field: 'status' });
      }
      if (draft && body.version !== undefined && body.version !== draft.version) {
        throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
      }
      if (
        draft &&
        !body.force &&
        draft.inputsVersion.getTime() === live.inputsVersion.getTime()
      ) {
        return;
      }

      const now = new Date();
      const result = calculateProgressiveOrientation(freshInput);

      if (!draft) {
        await this.repo.insertDraft(tx, scope, body.station, {
          status: 'DRAFT',
          inputsVersion: live.inputsVersion,
          generatedAt: now,
          finalizedAt: null,
          inputs: freshInput,
          result,
        });
        return;
      }

      const updated = await this.repo.updateDraftIfVersion(tx, scope, draft.id, draft.version, {
        status: 'DRAFT',
        inputsVersion: live.inputsVersion,
        generatedAt: now,
        finalizedAt: null,
        inputs: freshInput,
        result,
      });
      if (!updated) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
    });

    return this.getWorkspace(scope, body.station);
  }
}
