import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  buildOrganizationDiff,
  calculateOrganization,
  ErrorCode,
  formatRule,
  type OrganizationOverride,
  type OrganizationOverrideDeleteQuery,
  organizationReadiness,
  type OrganizationResponse,
  type OrganizationSnapshotSummary,
  type OrganizationStation,
  type OrganizationResult,
  resolveDefaults,
  type ResolvedRule,
  ruleLabelOptions,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { AppEvents } from '../../common/events.service';
import { DomainEvent } from '../../common/events.types';
import { UnitOfWork } from '../../db/unit-of-work';
import { OrganizationInputsService } from './organization-inputs.service';
import { OrganizationSettingsService } from './organization-settings.service';
import { OrganizationRepository } from './organization.repository';

@Injectable()
export class OrganizationService {
  constructor(
    private readonly repo: OrganizationRepository,
    private readonly inputs: OrganizationInputsService,
    private readonly settingsSvc: OrganizationSettingsService,
    private readonly uow: UnitOfWork,
    private readonly events: AppEvents,
  ) {}

  async compute(
    scope: OwnerScope,
    station: OrganizationStation,
    shouldRun = true,
  ): Promise<{ response: OrganizationResponse; resolved: ResolvedRule[] }> {
    const exec = this.repo.executor;
    const [snapshot, historyRows, settingsView, t1Snapshot] = await Promise.all([
      this.repo.loadSnapshot(exec, scope, station),
      this.repo.listSnapshotHistory(exec, scope, station),
      this.settingsSvc.get(scope),
      station === 'T1T2' ? this.repo.loadSnapshot(exec, scope, 'T1') : Promise.resolve(null),
    ]);

    const history: OrganizationSnapshotSummary[] = historyRows.map((h) => ({
      id: h.id,
      savedAt: h.savedAt.toISOString(),
      headcount: h.payload.result.establishment.counts.headcount,
      groupsNeeded: h.payload.result.establishment.groupsNeeded,
      proposedNew: h.payload.result.establishment.proposedNew,
      findingsCount: h.payload.result.findings.length,
    }));

    const diffWithPrevious =
      historyRows.length >= 2
        ? buildOrganizationDiff(
            historyRows[0]!.payload.result,
            historyRows[1]!.payload.result,
            'النسخة السابقة',
            historyRows[1]!.savedAt.toISOString(),
          )
        : null;

    if (scope.readOnly) {
      const pastResult = snapshot?.payload.result ?? null;
      const pastPairs = pastResult
        ? pastResult.findings
            .filter((f) => f.target.kind === 'STUDENT')
            .map((f) => ({ studentId: Number(f.target.id), diagnosisId: f.diagnosis.id }))
        : [];
      const handledLinks = await this.repo.findHandledActionLinks(exec, scope, pastPairs);
      const stationComparison =
        station === 'T1T2' && pastResult && t1Snapshot
          ? buildOrganizationDiff(
              pastResult,
              t1Snapshot.payload.result,
              'الفصل الأول',
              t1Snapshot.savedAt.toISOString(),
            )
          : null;

      return {
        response: {
          station,
          readiness: [{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }],
          result: pastResult,
          saved: snapshot ? { savedAt: snapshot.savedAt.toISOString(), stale: false } : null,
          rules: [],
          history,
          diffWithPrevious,
          stationComparison,
          settings: settingsView,
          rows: pastResult ? pastResult.rows.map((r) => r.row) : [],
          defaults: { rows: {}, flows: {} },
          input: null,
          handledLinks,
        },
        resolved: snapshot?.payload.resolved ?? [],
      };
    }

    const [{ input, counts, resolved }, latestInputsVersion] = await Promise.all([
      this.inputs.load(scope, station),
      this.repo.inputsVersion(exec, scope),
    ]);

    const readiness = organizationReadiness(counts);
    const blocked = readiness.some((r) => r.level === 'BLOCKING');
    const result: OrganizationResult | null = blocked
      ? null
      : shouldRun
        ? calculateOrganization(input)
        : (snapshot?.payload.result ?? null);

    const stale = snapshot
      ? Boolean(
          latestInputsVersion &&
            (!snapshot.inputsVersion ||
              latestInputsVersion.getTime() > snapshot.inputsVersion.getTime()),
        )
      : false;

    const rules = resolved.map((r) => ({
      id: r.id,
      target: r.target,
      textAr: formatRule(r, input.subjectNamesAr, ruleLabelOptions(AnalysisCode.EDUCATIONAL_ORGANIZATION)),
      diagnosisId: r.diagnosis.id,
      proposeGroup: r.proposeGroup,
    }));

    const activeResult = result ?? snapshot?.payload.result ?? null;
    const pairs = activeResult
      ? activeResult.findings
          .filter((f) => f.target.kind === 'STUDENT')
          .map((f) => ({ studentId: Number(f.target.id), diagnosisId: f.diagnosis.id }))
      : [];
    const [handledLinks, createdGroups] = await Promise.all([
      this.repo.findHandledActionLinks(exec, scope, pairs),
      this.repo.findCreatedGroupsBySourceRef
        ? this.repo.findCreatedGroupsBySourceRef(
            exec,
            scope,
            `${AnalysisCode.EDUCATIONAL_ORGANIZATION}:${scope.yearId}:${station}`,
          )
        : Promise.resolve({}),
    ]);

    const stationComparison =
      station === 'T1T2' && result && t1Snapshot
        ? buildOrganizationDiff(
            result,
            t1Snapshot.payload.result,
            'الفصل الأول',
            t1Snapshot.savedAt.toISOString(),
          )
        : null;

    return {
      response: {
        station,
        readiness,
        result,
        saved: snapshot ? { savedAt: snapshot.savedAt.toISOString(), stale } : null,
        rules,
        history,
        diffWithPrevious,
        stationComparison,
        settings: settingsView,
        rows: input.rows,
        defaults: resolveDefaults(input),
        input: result ? input : null,
        handledLinks,
        createdGroups,
      },
      resolved,
    };
  }

  async putOverride(
    scope: OwnerScope,
    input: OrganizationOverride,
  ): Promise<OrganizationResponse> {
    if (scope.readOnly) {
      throw new AppError(ErrorCode.FORBIDDEN, { details: { reason: 'PAST_YEAR_READ_ONLY' } });
    }
    await this.uow.execute((tx) => this.repo.upsertOverride(tx, scope, input));
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/analyses/educational-organization',
    });
    return (await this.compute(scope, input.station, true)).response;
  }

  async deleteOverride(
    scope: OwnerScope,
    params: OrganizationOverrideDeleteQuery,
  ): Promise<OrganizationResponse> {
    if (scope.readOnly) {
      throw new AppError(ErrorCode.FORBIDDEN, { details: { reason: 'PAST_YEAR_READ_ONLY' } });
    }
    await this.uow.execute((tx) => this.repo.deleteOverride(tx, scope, params));
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/analyses/educational-organization',
    });
    return (await this.compute(scope, params.station, true)).response;
  }
}
