import { Injectable } from '@nestjs/common';
import {
  type AnalysisRuleInput,
  type AnalysisRuleView,
  AppError,
  ErrorCode,
  formatRule,
  ruleLabelOptions,
  type RuleSubjectOption,
  type SchoolType,
} from '@oriachad/shared';
import { UnitOfWork } from '../db/unit-of-work';
import { type RuleRow, RulesRepository } from './rules.repository';

@Injectable()
export class RulesService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: RulesRepository,
  ) {}

  subjectNamesAr(): Promise<Record<string, string>> {
    return this.repo.subjectNamesAr(this.repo.executor);
  }

  subjectOptions(): Promise<RuleSubjectOption[]> {
    return this.repo.subjectOptions(this.repo.executor);
  }

  async list(q: {
    analysis?: string;
    diagnosisId?: number;
    target?: string;
    q?: string;
  }): Promise<AnalysisRuleView[]> {
    const rows = await this.repo.listRules(this.repo.executor, q);
    let views = await this.repo.toViews(this.repo.executor, rows);
    if (q.q?.trim()) {
      const needle = q.q.trim().toLowerCase();
      views = views.filter((r) => r.textAr.toLowerCase().includes(needle));
    }
    return views;
  }

  /** Active rules of one analysis for an adviser's school type (its own type or ALL). */
  activeFor(analysis: string, schoolType: SchoolType | null): Promise<RuleRow[]> {
    return this.repo.activeFor(this.repo.executor, analysis, schoolType);
  }

  async preview(input: AnalysisRuleInput): Promise<{ textAr: string }> {
    if (!(await this.repo.diagnosisExists(this.repo.executor, input.diagnosisId))) {
      throw new AppError(ErrorCode.NOT_FOUND, { field: 'diagnosisId' });
    }
    return { textAr: formatRule(input, await this.subjectNamesAr(), ruleLabelOptions(input.analysis)) };
  }

  async create(input: AnalysisRuleInput, actorUserId: number): Promise<AnalysisRuleView> {
    if (!(await this.repo.diagnosisExists(this.repo.executor, input.diagnosisId))) {
      throw new AppError(ErrorCode.NOT_FOUND, { field: 'diagnosisId' });
    }
    const row = await this.uow.execute(async (tx) => {
      const inserted = await this.repo.insertRule(tx, {
        ...input,
        analysis: input.analysis as RuleRow['analysis'],
      });
      await this.repo.recordAudit(tx, {
        actorUserId,
        action: 'ANALYSIS_RULE_CREATED',
        targetType: 'ANALYSIS_RULE',
        targetId: String(inserted.id),
      });
      return inserted;
    });
    return (await this.repo.toViews(this.repo.executor, [row]))[0]!;
  }

  async update(id: number, input: AnalysisRuleInput, actorUserId: number): Promise<AnalysisRuleView> {
    if (!(await this.repo.findActiveById(this.repo.executor, id))) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    if (!(await this.repo.diagnosisExists(this.repo.executor, input.diagnosisId))) {
      throw new AppError(ErrorCode.NOT_FOUND, { field: 'diagnosisId' });
    }
    const row = await this.uow.execute(async (tx) => {
      const updated = await this.repo.updateRule(tx, id, {
        ...input,
        analysis: input.analysis as RuleRow['analysis'],
        updatedAt: new Date(),
      });
      await this.repo.recordAudit(tx, {
        actorUserId,
        action: 'ANALYSIS_RULE_UPDATED',
        targetType: 'ANALYSIS_RULE',
        targetId: String(id),
      });
      return updated;
    });
    return (await this.repo.toViews(this.repo.executor, [row]))[0]!;
  }

  async archive(id: number, actorUserId: number): Promise<void> {
    if (!(await this.repo.findActiveById(this.repo.executor, id))) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    await this.uow.execute(async (tx) => {
      await this.repo.updateRule(tx, id, { archivedAt: new Date(), updatedAt: new Date() });
      await this.repo.recordAudit(tx, {
        actorUserId,
        action: 'ANALYSIS_RULE_ARCHIVED',
        targetType: 'ANALYSIS_RULE',
        targetId: String(id),
      });
    });
  }
}
