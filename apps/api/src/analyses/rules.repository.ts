import { Inject, Injectable } from '@nestjs/common';
import {
  type AnalysisRuleView,
  formatRule,
  type RuleSubjectOption,
  type RuleTarget,
  ruleLabelOptions,
  type SchoolType,
} from '@oriachad/shared';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  analysisRules,
  auditLog,
  curriculum,
  diagnoses,
  levels,
  streams,
  subjects,
} from '../db/schema/index';

export type RuleRow = typeof analysisRules.$inferSelect;

@Injectable()
export class RulesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async subjectNamesAr(executor: Executor = this.db): Promise<Record<string, string>> {
    const rows = await executor.select({ code: subjects.code, nameAr: subjects.nameAr }).from(subjects);
    return Object.fromEntries(rows.map((r) => [r.code, r.nameAr]));
  }

  async subjectOptions(executor: Executor = this.db): Promise<RuleSubjectOption[]> {
    const rows = await executor
      .select({
        code: subjects.code,
        nameAr: subjects.nameAr,
        schoolType: levels.schoolType,
        levelCode: levels.code,
        streamCode: streams.code,
      })
      .from(subjects)
      .leftJoin(curriculum, eq(curriculum.subjectCode, subjects.code))
      .leftJoin(levels, eq(levels.id, curriculum.levelId))
      .leftJoin(streams, eq(streams.id, curriculum.streamId))
      .orderBy(asc(subjects.nameAr));

    const byCode = new Map<string, RuleSubjectOption>();
    for (const r of rows) {
      let entry = byCode.get(r.code);
      if (!entry) {
        entry = { code: r.code, nameAr: r.nameAr, scopes: [] };
        byCode.set(r.code, entry);
      }
      if (r.schoolType && r.levelCode) {
        const exists = entry.scopes!.some(
          (s) =>
            s.schoolType === r.schoolType &&
            s.levelCode === r.levelCode &&
            s.streamCode === (r.streamCode ?? null),
        );
        if (!exists) {
          entry.scopes!.push({
            schoolType: r.schoolType,
            levelCode: r.levelCode,
            streamCode: r.streamCode ?? null,
          });
        }
      }
    }
    return [...byCode.values()];
  }

  listRules(
    executor: Executor = this.db,
    q: { analysis?: string; diagnosisId?: number; target?: string },
  ): Promise<RuleRow[]> {
    return executor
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
  }

  activeFor(
    executor: Executor = this.db,
    analysis: string,
    schoolType: SchoolType | null,
  ): Promise<RuleRow[]> {
    const types: Array<RuleRow['schoolType']> = schoolType ? ['ALL', schoolType] : ['ALL'];
    return executor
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

  async findActiveById(executor: Executor = this.db, id: number): Promise<RuleRow | null> {
    const [row] = await executor
      .select()
      .from(analysisRules)
      .where(and(eq(analysisRules.id, id), isNull(analysisRules.archivedAt)));
    return row ?? null;
  }

  async diagnosisExists(executor: Executor = this.db, id: number): Promise<boolean> {
    const [d] = await executor
      .select({ id: diagnoses.id })
      .from(diagnoses)
      .where(and(eq(diagnoses.id, id), isNull(diagnoses.archivedAt)));
    return Boolean(d);
  }

  async insertRule(executor: Executor, values: typeof analysisRules.$inferInsert): Promise<RuleRow> {
    const [row] = await executor.insert(analysisRules).values(values).returning();
    return row!;
  }

  async updateRule(
    executor: Executor,
    id: number,
    values: Partial<typeof analysisRules.$inferInsert>,
  ): Promise<RuleRow> {
    const [row] = await executor
      .update(analysisRules)
      .set(values)
      .where(eq(analysisRules.id, id))
      .returning();
    return row!;
  }

  async recordAudit(executor: Executor, entry: typeof auditLog.$inferInsert): Promise<void> {
    await executor.insert(auditLog).values(entry);
  }

  async toViews(executor: Executor = this.db, rows: RuleRow[]): Promise<AnalysisRuleView[]> {
    if (rows.length === 0) return [];
    const [names, ds] = await Promise.all([
      this.subjectNamesAr(executor),
      executor
        .select({ id: diagnoses.id, titleAr: diagnoses.titleAr, categoryAr: diagnoses.categoryAr })
        .from(diagnoses)
        .where(inArray(diagnoses.id, [...new Set(rows.map((r) => r.diagnosisId))])),
    ]);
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
      levelCodes: r.levelCodes,
      streamCodes: r.streamCodes,
      textAr: formatRule(r, names, ruleLabelOptions(r.analysis)),
    }));
  }
}
