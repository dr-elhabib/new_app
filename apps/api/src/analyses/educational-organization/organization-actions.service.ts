import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  ErrorCode,
  type FollowUpRow,
  type GroupView,
  type InterviewView,
  type OrganizationStation,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { FollowUpsService } from '../../casework/follow-ups.service';
import { GroupsService } from '../../casework/groups.service';
import { InterviewsService } from '../../casework/interviews.service';
import { AppEvents } from '../../common/events.service';
import { DomainEvent } from '../../common/events.types';
import { UnitOfWork } from '../../db/unit-of-work';
import { OrganizationRepository } from './organization.repository';

@Injectable()
export class OrganizationActionsService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: OrganizationRepository,
    private readonly groups: GroupsService,
    private readonly interviews: InterviewsService,
    private readonly followUps: FollowUpsService,
    private readonly events: AppEvents,
  ) {}

  private async saved(scope: OwnerScope, station: OrganizationStation) {
    const snapshot = await this.repo.loadSnapshot(this.repo.executor, scope, station);
    if (!snapshot) {
      throw new AppError(ErrorCode.CONFLICT, { message: 'احفظ النتيجة أولا' });
    }
    return snapshot.payload;
  }

  async acceptGroup(
    scope: OwnerScope,
    station: OrganizationStation,
    ruleId: number,
  ): Promise<GroupView> {
    const { result } = await this.saved(scope, station);
    const proposal = result.proposedGroups.find((g) => g.ruleId === ruleId);
    if (!proposal) throw new AppError(ErrorCode.NOT_FOUND);

    const groupId = await this.uow.execute(async (tx) => {
      const id = await this.groups.upsertForRule(tx, scope, {
        sourceRef: `${AnalysisCode.EDUCATIONAL_ORGANIZATION}:${scope.yearId}:${station}`,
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

  async planInterview(
    scope: OwnerScope,
    input: {
      station: OrganizationStation;
      ruleId: number;
      studentId: number;
      clientSubmissionId: string;
    },
  ): Promise<{ view: InterviewView; created: boolean }> {
    const { station, ruleId, studentId } = input;
    const { result, resolved } = await this.saved(scope, station);
    const matched = result.findings.some(
      (f) => f.ruleId === ruleId && f.target.kind === 'STUDENT' && f.target.id === studentId,
    );
    const rule = resolved.find((r) => r.id === ruleId);
    if (!matched || !rule) throw new AppError(ErrorCode.NOT_FOUND);

    return this.interviews.createOnce(scope, {
      kind: 'INDIVIDUAL',
      studentId,
      diagnosisId: rule.diagnosis.id,
      clientSubmissionId: input.clientSubmissionId,
    });
  }

  async createFollowUp(
    scope: OwnerScope,
    input: { station: OrganizationStation; ruleId: number; studentId: number },
  ): Promise<{ view: FollowUpRow; created: boolean }> {
    const { station, ruleId, studentId } = input;
    const { result, resolved } = await this.saved(scope, station);
    const matched = result.findings.some(
      (f) => f.ruleId === ruleId && f.target.kind === 'STUDENT' && f.target.id === studentId,
    );
    const rule = resolved.find((r) => r.id === ruleId);
    if (!matched || !rule) throw new AppError(ErrorCode.NOT_FOUND);

    const existingId = await this.repo.findOpenFollowUpForDiagnosis(
      this.repo.executor,
      scope,
      studentId,
      rule.diagnosis.id,
    );
    if (existingId !== null) {
      return { view: await this.followUps.get(scope, existingId), created: false };
    }

    const view = await this.followUps.create(scope, {
      kind: 'INDIVIDUAL',
      studentId,
      diagnosisId: rule.diagnosis.id,
      titleAr: rule.diagnosis.titleAr,
    });
    return { view, created: true };
  }
}
