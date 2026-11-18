import { Inject, Injectable } from '@nestjs/common';
import {
  type AnalysisRuleInput,
  type AnalysisRuleView,
  AppError,
  ErrorCode,
  formatRule,
  type RuleTarget,
  type SchoolType,
} from '@oriachad/shared';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { analysisRules, auditLog, diagnoses, subjects } from '../db/schema/index';

type RuleRow = typeof analysisRules.$inferSelect;

@Injectable()
export class RulesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async subjectNamesAr(): Promise<Record<string, string>> {
    const rows = await this.db.select({ code: subjects.code, nameAr: subjects.nameAr }).from(subjects);
    return Object.fromEntries(rows.map((r) => [r.code, r.nameAr]));
  }

  async list(q: {
    analysis?: string;
    diagnosisId?: number;
    target?: string;
    q?: string;
  }): Promise<AnalysisRuleView[]> {
    const rows = await this.db
      .select()
      .from(analysisRules)
      .where(
        and(
          isNull(analysisRules.archivedAt),
          q.analysis ? eq(analysisRules.analysis, q.analysis as RuleRow['analysis']) : undefined,
          q.diagnosisId ? eq(analysisRules.diagnosisId, q.diagnosisId) : undefined,
          q.target && q.target !== 'ALL' ? eq(analysisRules.target, q.target as RuleRow['target']) : undefined,
        ),
      )
      .orderBy(asc(analysisRules.analysis), asc(analysisRules.position), asc(analysisRules.id));
    let views = await this.views(rows);
    if (q.q?.trim()) {
      const needle = q.q.trim().toLowerCase();
      views = views.filter((r) => r.textAr.toLowerCase().includes(needle));
    }
    return views;
  }

  /** Active rules of one analysis for an adviser's school type (its own type or ALL). */
  async activeFor(analysis: string, schoolType: SchoolType | null): Promise<RuleRow[]> {
    const types: Array<RuleRow['schoolType']> = schoolType ? ['ALL', schoolType] : ['ALL'];
    return this.db
      .select()
      .from(analysisRules)
      .where(
        and(
          isNull(analysisRules.archivedAt),
          eq(analysisRules.analysis, analysis as RuleRow['analysis']),
          inArray(analysisRules.schoolType, types),
        ),
      )
      .orderBy(asc(analysisRules.position), asc(analysisRules.id));
  }

  async preview(input: AnalysisRuleInput): Promise<{ textAr: string }> {
    await this.assertDiagnosis(input.diagnosisId);
    return { textAr: formatRule(input, await this.subjectNamesAr()) };
  }

  async create(input: AnalysisRuleInput, actorUserId: number): Promise<AnalysisRuleView> {
    await this.assertDiagnosis(input.diagnosisId);
    const [row] = await this.db
      .insert(analysisRules)
      .values({ ...input, analysis: input.analysis as RuleRow['analysis'] })
      .returning();
    await this.audit('ANALYSIS_RULE_CREATED', row!.id, actorUserId);
    return (await this.views([row!]))[0]!;
  }

  async update(id: number, input: AnalysisRuleInput, actorUserId: number): Promise<AnalysisRuleView> {
    await this.findActive(id);
    await this.assertDiagnosis(input.diagnosisId);
    const [row] = await this.db
      .update(analysisRules)
      .set({ ...input, analysis: input.analysis as RuleRow['analysis'], updatedAt: new Date() })
      .where(eq(analysisRules.id, id))
      .returning();
    await this.audit('ANALYSIS_RULE_UPDATED', id, actorUserId);
    return (await this.views([row!]))[0]!;
  }

  async archive(id: number, actorUserId: number): Promise<void> {
    await this.findActive(id);
    await this.db
      .update(analysisRules)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(analysisRules.id, id));
    await this.audit('ANALYSIS_RULE_ARCHIVED', id, actorUserId);
  }

  private async findActive(id: number): Promise<RuleRow> {
    const [row] = await this.db
      .select()
      .from(analysisRules)
      .where(and(eq(analysisRules.id, id), isNull(analysisRules.archivedAt)));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return row;
  }

  private async assertDiagnosis(id: number): Promise<void> {
    const [d] = await this.db
      .select({ id: diagnoses.id })
      .from(diagnoses)
      .where(and(eq(diagnoses.id, id), isNull(diagnoses.archivedAt)));
    if (!d) throw new AppError(ErrorCode.NOT_FOUND, { field: 'diagnosisId' });
  }

  private async audit(action: string, id: number, actorUserId: number): Promise<void> {
    await this.db
      .insert(auditLog)
      .values({ actorUserId, action, targetType: 'ANALYSIS_RULE', targetId: String(id) });
  }

  private async views(rows: RuleRow[]): Promise<AnalysisRuleView[]> {
    if (rows.length === 0) return [];
    const names = await this.subjectNamesAr();
    const ds = await this.db
      .select({ id: diagnoses.id, titleAr: diagnoses.titleAr, categoryAr: diagnoses.categoryAr })
      .from(diagnoses)
      .where(inArray(diagnoses.id, [...new Set(rows.map((r) => r.diagnosisId))]));
    const byId = new Map(ds.map((d) => [d.id, d]));
    return rows.map((r) => ({
      id: r.id,
      analysis: r.analysis,
      schoolType: r.schoolType,
      target: r.target as RuleTarget,
      combine: r.combine,
      conditions: r.conditions,
      diagnosisId: r.diagnosisId,
      diagnosisTitleAr: byId.get(r.diagnosisId)?.titleAr ?? '',
      diagnosisCategoryAr: byId.get(r.diagnosisId)?.categoryAr ?? '',
      proposeGroup: r.proposeGroup,
      textAr: formatRule(r, names),
    }));
  }
}
