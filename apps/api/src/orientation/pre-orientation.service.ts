import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  calculatePreOrientation,
  diffPreOrientationStations,
  ErrorCode,
  ORIENTATION_LEVELS,
  type OrientationOverrideView,
  type OrientationStation,
  type PreOrientationGenerateInput,
  type PreOrientationInput,
  type PreOrientationOverride,
  type PreOrientationResult,
  type PreOrientationSettingsBody,
  preOrientationSettingsBodySchema,
  type PreOrientationSettingsUpsertInput,
  type PreOrientationSettingsView,
  type PreOrientationWorkspaceResponse,
  readinessBlocks,
  samePreOrientationInputs,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { GroupsService } from '../casework/groups.service';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { type LiveStationInputs, PreOrientationInputsService } from './pre-orientation-inputs.service';
import {
  type DraftRow,
  type OverrideRow,
  PreOrientationRepository,
  type SettingsRow,
} from './pre-orientation.repository';

export function toOverrideView(row: OverrideRow): OrientationOverrideView {
  return {
    id: row.id,
    studentId: row.studentId,
    phase: row.phase,
    optionId: row.optionId,
    reasonAr: row.reasonAr,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toEngineOverrides(rows: OverrideRow[]): PreOrientationOverride[] {
  return rows.map((r) => ({ studentId: r.studentId, phase: r.phase, optionId: r.optionId, reasonAr: r.reasonAr }));
}

/** The draft's frozen inputs with the overrides it carries now, and the result they give. */
export function currentDraftResult(draft: DraftRow, overrides: OverrideRow[]): { inputs: PreOrientationInput; result: PreOrientationResult } {
  const inputs: PreOrientationInput = { ...draft.inputs, overrides: toEngineOverrides(overrides) };
  // A finalized draft shows exactly what was frozen; a working draft reflects its overrides at once.
  return { inputs, result: draft.status === 'FINAL' ? draft.result : calculatePreOrientation(inputs) };
}

function parseSettings(body: Record<string, unknown> | undefined): PreOrientationSettingsBody {
  const parsed = preOrientationSettingsBodySchema.safeParse(body ?? {});
  return parsed.success ? parsed.data : preOrientationSettingsBodySchema.parse({});
}

function toSettingsView(row: SettingsRow | null): PreOrientationSettingsView {
  return {
    body: parseSettings(row?.body),
    version: row?.version ?? 0,
    updatedAt: row ? row.updatedAt.toISOString() : null,
  };
}

/** The pre-orientation workspace: reading a station, its settings, and generating its draft (spec §7). */
@Injectable()
export class PreOrientationService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: PreOrientationRepository,
    private readonly inputs: PreOrientationInputsService,
    private readonly groups: GroupsService,
  ) {}

  /** Readiness, settings and the station's draft; never runs the engine on its own (no auto-run). */
  async getWorkspace(scope: OwnerScope, station: OrientationStation): Promise<PreOrientationWorkspaceResponse> {
    const exec = this.repo.executor;
    const [draft, settingsRow, latest, f1Latest] = await Promise.all([
      this.repo.findDraft(exec, scope, station),
      this.repo.findSettings(exec, scope),
      this.repo.findLatestHistory(exec, scope, station),
      station === 'T1T2' ? this.repo.findLatestHistory(exec, scope, 'T1') : Promise.resolve(null),
    ]);
    // Past years are history only: no live data is loaded or compared (spec §4.7).
    const live = scope.readOnly ? null : await this.inputs.load(exec, scope, station);
    const overrides = draft ? await this.repo.listOverrides(exec, draft.id) : [];
    const current = draft ? currentDraftResult(draft, overrides) : null;
    const pairs = current
      ? current.result.findings
          .filter((f) => f.target.kind === 'STUDENT')
          .map((f) => ({ studentId: Number(f.target.id), diagnosisId: f.diagnosis.id }))
      : [];
    const [handledLinks, createdGroups] = await Promise.all([
      this.repo.findHandledActionLinks(exec, scope, pairs),
      this.groups.findCreatedBySourceRef(scope, `${AnalysisCode.STREAM_FIT}:${scope.yearId}:${station}`),
    ]);

    return {
      station,
      readiness: live?.readiness ?? [],
      settings: toSettingsView(settingsRow),
      settingsScope: live?.settingsScope ?? { levels: [], streamOptions: [] },
      draft:
        draft && current
          ? {
              id: draft.id,
              status: draft.status,
              version: draft.version,
              inputsVersion: draft.inputsVersion.toISOString(),
              generatedAt: draft.generatedAt.toISOString(),
              finalizedAt: draft.finalizedAt?.toISOString() ?? null,
              stale: live ? !samePreOrientationInputs(live.input, draft.inputs) : false,
              lastFinalizedAt: latest?.finalizedAt.toISOString() ?? null,
              inputs: current.inputs,
              result: current.result,
            }
          : null,
      overrides: overrides.map(toOverrideView),
      rules: live?.rules ?? [],
      diffFromF1: f1Latest && current ? diffPreOrientationStations(f1Latest.result, current.result) : null,
      handledLinks,
      createdGroups,
    };
  }

  /**
   * Saves the year's settings when the client still holds the current `version` (409 otherwise).
   * The switched-on unoffered options are kept as stored: the desires toggle owns them.
   */
  async saveSettings(scope: OwnerScope, input: PreOrientationSettingsUpsertInput): Promise<PreOrientationSettingsView> {
    const options = await this.repo.listOptions(this.repo.executor);
    const streamIds = new Set(options.filter((o) => o.type === 'STREAM').map((o) => String(o.id)));
    if (Object.keys(input.body.targetStreams).some((id) => !streamIds.has(id))) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'body.targetStreams' });
    }
    const levels = new Set<string>(ORIENTATION_LEVELS);
    if (Object.keys(input.body.levelStreamRules).some((k) => !levels.has(k.split('|')[0] ?? ''))) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'body.levelStreamRules' });
    }

    const row = await this.uow.execute(async (tx) => {
      const existing = await this.repo.findSettings(tx, scope);
      const body: PreOrientationSettingsBody = {
        levelStreamRules: input.body.levelStreamRules,
        targetStreams: input.body.targetStreams,
        enabledUnofferedOptionIds: parseSettings(existing?.body).enabledUnofferedOptionIds,
      };
      if (!existing) {
        if (input.version !== undefined) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
        return this.repo.insertSettings(tx, scope, body);
      }
      if (input.version !== existing.version) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
      return this.repo.updateSettingsIfVersion(tx, scope, body, existing.version);
    });
    if (!row) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
    return toSettingsView(row);
  }

  /**
   * Freezes the station's live inputs into its draft and computes it (spec §7.7). Unchanged inputs
   * return the existing draft unless `force`; a finalized draft must be reopened first.
   */
  async generate(scope: OwnerScope, body: PreOrientationGenerateInput): Promise<PreOrientationWorkspaceResponse> {
    // Inputs are read before the transaction (rules and subjects come through other services);
    // the draft's version guards the write against anything that changed in between.
    const live = await this.inputs.load(this.repo.executor, scope, body.station);
    if (readinessBlocks(live.readiness)) throw new AppError(ErrorCode.CONFLICT, { field: 'readiness' });
    await this.uow.execute((tx) => this.writeDraft(tx, scope, body, live));
    return this.getWorkspace(scope, body.station);
  }

  private async writeDraft(
    tx: Executor,
    scope: OwnerScope,
    body: PreOrientationGenerateInput,
    live: LiveStationInputs,
  ): Promise<void> {

    const draft = await this.repo.findDraft(tx, scope, body.station);
    if (draft?.status === 'FINAL') throw new AppError(ErrorCode.CONFLICT, { field: 'status' });
    if (draft && body.version !== undefined && body.version !== draft.version) {
      throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
    }
    if (draft && !body.force && samePreOrientationInputs(live.input, draft.inputs)) return;

    const now = new Date();
    if (!draft) {
      // A concurrent first generate may have won the insert: its draft stands (idempotent).
      await this.repo.insertDraft(tx, scope, body.station, {
        status: 'DRAFT',
        inputsVersion: live.changedAt ?? now,
        generatedAt: now,
        finalizedAt: null,
        inputs: live.input,
        result: calculatePreOrientation(live.input),
      });
      return;
    }

    // Overrides survive a regeneration; those of students no longer in the station are dropped,
    // and the engine flags the rest that no longer apply (invalidOverrides).
    await this.repo.deleteOverridesOutside(tx, draft.id, live.input.students.map((s) => s.id));
    const overrides = await this.repo.listOverrides(tx, draft.id);
    const updated = await this.repo.updateDraftIfVersion(tx, scope, draft.id, draft.version, {
      status: 'DRAFT',
      inputsVersion: live.changedAt ?? now,
      generatedAt: now,
      finalizedAt: null,
      inputs: live.input,
      result: calculatePreOrientation({ ...live.input, overrides: toEngineOverrides(overrides) }),
    });
    if (!updated) throw new AppError(ErrorCode.CONFLICT, { field: 'version' });
  }
}
