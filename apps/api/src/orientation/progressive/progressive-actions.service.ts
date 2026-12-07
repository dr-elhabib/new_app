import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  ErrorCode,
  type GroupView,
  type InterviewView,
  type OrientationStation,
  type ProgressiveFollowUpInput,
  type ProgressiveGroupInput,
  type ProgressiveInterviewInput,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { FollowUpsService } from '../../casework/follow-ups.service';
import { GroupsService } from '../../casework/groups.service';
import { InterviewsService } from '../../casework/interviews.service';
import { AppEvents } from '../../common/events.service';
import { DomainEvent } from '../../common/events.types';
import { UnitOfWork } from '../../db/unit-of-work';
import { type ProgressiveDraftRow, ProgressiveRepository } from './progressive.repository';

@Injectable()
export class ProgressiveActionsService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: ProgressiveRepository,
    private readonly groups: GroupsService,
    private readonly interviews: InterviewsService,
    private readonly followUps: FollowUpsService,
    private readonly events: AppEvents,
  ) {}

  private async currentDraft(scope: OwnerScope, station: OrientationStation): Promise<ProgressiveDraftRow> {
    const draft = await this.repo.findDraft(this.repo.executor, scope, station);
    if (!draft) throw new AppError(ErrorCode.NOT_FOUND, { field: 'station' });
    return draft;
  }

  async acceptGroup(scope: OwnerScope, input: ProgressiveGroupInput): Promise<GroupView> {
    const { result } = await this.currentDraft(scope, input.station);
    const proposal = result.proposedGroups.find((g) => g.ruleId === input.ruleId);
    if (!proposal) throw new AppError(ErrorCode.NOT_FOUND, { field: 'ruleId' });

    const groupId = await this.uow.execute(async (tx) => {
      const id = await this.groups.upsertForRule(tx, scope, {
        sourceRef: `${AnalysisCode.PROGRESSIVE_ORIENTATION}:${scope.yearId}:${input.station}`,
        ruleKey: String(input.ruleId),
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

  async planInterview(
    scope: OwnerScope,
    input: ProgressiveInterviewInput,
  ): Promise<{ view: InterviewView; created: boolean }> {
    const { inputs, result } = await this.currentDraft(scope, input.station);
    const matched = result.findings.some(
      (f) =>
        f.ruleId === input.ruleId &&
        f.target.kind === 'STUDENT' &&
        Number(f.target.id) === input.studentId,
    );
    const rule = inputs.rules.find((r) => r.id === input.ruleId);
    if (!matched || !rule) throw new AppError(ErrorCode.NOT_FOUND, { field: 'ruleId' });

    return this.interviews.createOnce(scope, {
      kind: 'INDIVIDUAL',
      studentId: input.studentId,
      diagnosisId: rule.diagnosis.id,
      clientSubmissionId: input.clientSubmissionId,
    });
  }

  async openFollowUp(
    scope: OwnerScope,
    input: ProgressiveFollowUpInput,
  ): Promise<ReturnType<FollowUpsService['create']>> {
    const { inputs, result } = await this.currentDraft(scope, input.station);
    const matched = result.findings.some(
      (f) =>
        f.ruleId === input.ruleId &&
        f.target.kind === 'STUDENT' &&
        Number(f.target.id) === input.studentId,
    );
    const rule = inputs.rules.find((r) => r.id === input.ruleId);
    if (!matched || !rule) throw new AppError(ErrorCode.NOT_FOUND, { field: 'ruleId' });

    return this.followUps.create(scope, {
      kind: 'INDIVIDUAL',
      studentId: input.studentId,
      diagnosisId: rule.diagnosis.id,
      titleAr: rule.diagnosis.titleAr,
    });
  }
}
