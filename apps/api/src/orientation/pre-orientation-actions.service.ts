import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  ErrorCode,
  type GroupView,
  type InterviewView,
  type OrientationStation,
  type PreOrientationInterviewInput,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { GroupsService } from '../casework/groups.service';
import { InterviewsService } from '../casework/interviews.service';
import { AppEvents } from '../common/events.service';
import { DomainEvent } from '../common/events.types';
import { UnitOfWork } from '../db/unit-of-work';
import { type HistoryRow, PreOrientationRepository } from './pre-orientation.repository';

/**
 * Results → actions: a proposed group or an interview, always from the station's latest
 * finalized copy, so an action matches what the adviser approved and printed.
 */
@Injectable()
export class PreOrientationActionsService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: PreOrientationRepository,
    private readonly groups: GroupsService,
    private readonly interviews: InterviewsService,
    private readonly events: AppEvents,
  ) {}

  private async finalized(scope: OwnerScope, station: OrientationStation): Promise<HistoryRow> {
    const latest = await this.repo.findLatestHistory(this.repo.executor, scope, station);
    if (!latest) throw new AppError(ErrorCode.NOT_FOUND, { field: 'station' });
    return latest;
  }

  async acceptGroup(scope: OwnerScope, station: OrientationStation, ruleId: number): Promise<GroupView> {
    const { result } = await this.finalized(scope, station);
    const proposal = result.proposedGroups.find((g) => g.ruleId === ruleId);
    if (!proposal) throw new AppError(ErrorCode.NOT_FOUND, { field: 'ruleId' });

    const groupId = await this.uow.execute(async (tx) => {
      const id = await this.groups.upsertForRule(tx, scope, {
        sourceRef: `${AnalysisCode.STREAM_FIT}:${scope.yearId}:${station}`,
        ruleKey: String(ruleId),
        nameAr: proposal.nameAr,
        studentIds: proposal.studentIds,
      });
      await this.repo.setGroupDiagnosis(tx, scope, id, proposal.diagnosisId);
      return id;
    });
    await this.events.emitDomain(DomainEvent.GROUP_CREATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      groupId,
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/casework/groups',
    });
    return this.groups.get(scope, groupId);
  }

  /** 201 when new, 200 with the first interview on a repeat of `clientSubmissionId`. */
  async planInterview(
    scope: OwnerScope,
    input: PreOrientationInterviewInput,
  ): Promise<{ view: InterviewView; created: boolean }> {
    const { inputs, result } = await this.finalized(scope, input.station);
    const matched = result.findings.some(
      (f) => f.ruleId === input.ruleId && f.target.kind === 'STUDENT' && Number(f.target.id) === input.studentId,
    );
    const rule = (inputs.rules ?? []).find((r) => r.id === input.ruleId);
    if (!matched || !rule) throw new AppError(ErrorCode.NOT_FOUND, { field: 'ruleId' });
    return this.interviews.createOnce(scope, {
      kind: 'INDIVIDUAL',
      studentId: input.studentId,
      diagnosisId: rule.diagnosis.id,
      clientSubmissionId: input.clientSubmissionId,
    });
  }
}
