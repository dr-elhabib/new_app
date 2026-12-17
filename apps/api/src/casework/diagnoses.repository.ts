import { Inject, Injectable } from '@nestjs/common';
import {
  type AdviserSupportDto,
  type AnalysisCode,
  type DiagnosisSupport,
  type DiagnosisView,
  type DirectionShedDto,
  type MergedSupportItem,
  type RequiredProcedureDto,
  type SupportCounselorDto,
  type SupportStudentDto,
} from '@oriachad/shared';
import { and, asc, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  adviserSupports,
  analysisRules,
  auditLog,
  diagnoses,
} from '../db/schema/index';

export interface DiagnosisListFilters {
  q?: string;
  category?: string;
  analysis?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export type DiagnosisRow = typeof diagnoses.$inferSelect;
export type AdviserSupportRow = typeof adviserSupports.$inferSelect;

export interface DiagnosisResourcesBundle {
  supportStudents: SupportStudentDto[];
  supportCounselors: SupportCounselorDto[];
  requiredProcedures: RequiredProcedureDto[];
  directionSheds: DirectionShedDto[];
}

@Injectable()
export class DiagnosesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async listDiagnoses(
    executor: Executor = this.db,
    filters?: DiagnosisListFilters,
  ): Promise<DiagnosisRow[]> {
    const conditions = [isNull(diagnoses.archivedAt)];
    if (filters?.category) {
      conditions.push(eq(diagnoses.categoryAr, filters.category));
    }
    if (filters?.analysis) {
      const linked = await executor
        .selectDistinct({ diagnosisId: analysisRules.diagnosisId })
        .from(analysisRules)
        .where(
          and(
            eq(analysisRules.analysis, filters.analysis as AnalysisCode),
            isNull(analysisRules.archivedAt),
          ),
        );
      const linkedIds = linked.map((r) => r.diagnosisId);
      if (linkedIds.length === 0) return [];
      conditions.push(inArray(diagnoses.id, linkedIds));
    }
    if (filters?.q) {
      const q = `%${filters.q}%`;
      conditions.push(
        or(
          ilike(diagnoses.titleAr, q),
          ilike(diagnoses.categoryAr, q),
          ilike(diagnoses.descriptionAr, q),
        )!,
      );
    }

    const sortOrderFn = filters?.sortOrder === 'desc' ? desc : asc;
    let orderClause = [asc(diagnoses.titleAr)];
    if (filters?.sortBy === 'titleAr') {
      orderClause = [sortOrderFn(diagnoses.titleAr), asc(diagnoses.categoryAr)];
    } else if (filters?.sortBy === 'categoryAr' || filters?.sortBy === 'category') {
      orderClause = [sortOrderFn(diagnoses.categoryAr), asc(diagnoses.titleAr)];
    } else if (filters?.sortBy === 'version') {
      orderClause = [sortOrderFn(diagnoses.version), asc(diagnoses.titleAr)];
    } else if (filters?.sortBy === 'id') {
      orderClause = [sortOrderFn(diagnoses.id)];
    }

    return executor
      .select()
      .from(diagnoses)
      .where(and(...conditions))
      .orderBy(...orderClause);
  }

  async findDiagnosisById(
    executor: Executor = this.db,
    id: number,
  ): Promise<DiagnosisRow | null> {
    const [row] = await executor
      .select()
      .from(diagnoses)
      .where(and(eq(diagnoses.id, id), isNull(diagnoses.archivedAt)));
    return row ?? null;
  }

  async findDiagnosesByIds(
    executor: Executor = this.db,
    ids: number[],
  ): Promise<DiagnosisRow[]> {
    if (ids.length === 0) return [];
    return executor
      .select()
      .from(diagnoses)
      .where(and(inArray(diagnoses.id, ids), isNull(diagnoses.archivedAt)));
  }

  async insertDiagnosis(
    executor: Executor = this.db,
    values: typeof diagnoses.$inferInsert,
  ): Promise<DiagnosisRow> {
    const [created] = await executor.insert(diagnoses).values(values).returning();
    return created!;
  }

  async updateDiagnosis(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof diagnoses.$inferInsert>,
  ): Promise<DiagnosisRow | null> {
    const [updated] = await executor
      .update(diagnoses)
      .set(values)
      .where(eq(diagnoses.id, id))
      .returning();
    return updated ?? null;
  }

  async findRulesReferencingDiagnosis(
    executor: Executor = this.db,
    diagnosisId: number,
  ): Promise<Array<{ id: number; analysis: string }>> {
    return executor
      .select({ id: analysisRules.id, analysis: analysisRules.analysis })
      .from(analysisRules)
      .where(and(eq(analysisRules.diagnosisId, diagnosisId), isNull(analysisRules.archivedAt)));
  }

  async listAdviserSupports(
    executor: Executor = this.db,
    scope: OwnerScope,
    diagnosisId?: number,
  ): Promise<AdviserSupportRow[]> {
    const conditions = [
      eq(adviserSupports.adviserId, scope.adviserId),
      isNull(adviserSupports.archivedAt),
    ];
    if (diagnosisId !== undefined) {
      conditions.push(eq(adviserSupports.diagnosisId, diagnosisId));
    }
    return executor
      .select()
      .from(adviserSupports)
      .where(and(...conditions))
      .orderBy(desc(adviserSupports.createdAt));
  }

  async findOwnedSupportById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<AdviserSupportRow | null> {
    const [row] = await executor
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.id, id),
          eq(adviserSupports.adviserId, scope.adviserId),
          isNull(adviserSupports.archivedAt),
        ),
      );
    return row ?? null;
  }

  async insertAdviserSupport(
    executor: Executor = this.db,
    values: typeof adviserSupports.$inferInsert,
  ): Promise<AdviserSupportRow> {
    const [created] = await executor.insert(adviserSupports).values(values).returning();
    return created!;
  }

  async updateAdviserSupport(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof adviserSupports.$inferInsert>,
  ): Promise<AdviserSupportRow | null> {
    const [updated] = await executor
      .update(adviserSupports)
      .set(values)
      .where(eq(adviserSupports.id, id))
      .returning();
    return updated ?? null;
  }

  async listPendingSuggestions(executor: Executor = this.db): Promise<AdviserSupportRow[]> {
    return executor
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.suggestionStatus, 'PENDING'),
          isNull(adviserSupports.archivedAt),
        ),
      )
      .orderBy(desc(adviserSupports.suggestedAt));
  }

  async findPendingSuggestionById(
    executor: Executor = this.db,
    id: number,
  ): Promise<AdviserSupportRow | null> {
    const [row] = await executor
      .select()
      .from(adviserSupports)
      .where(
        and(
          eq(adviserSupports.id, id),
          eq(adviserSupports.suggestionStatus, 'PENDING'),
          isNull(adviserSupports.archivedAt),
        ),
      );
    return row ?? null;
  }

  async recordAudit(
    executor: Executor = this.db,
    entry: typeof auditLog.$inferInsert,
  ): Promise<void> {
    await executor.insert(auditLog).values(entry);
  }

  toMergedView(
    diag: DiagnosisRow,
    privates: AdviserSupportRow[],
    resources?: DiagnosisResourcesBundle,
  ): DiagnosisView {
    const officialSupports: MergedSupportItem[] = (diag.supports ?? []).map((s: DiagnosisSupport) => ({
      key: s.key,
      titleAr: s.titleAr,
      bodyAr: s.bodyAr,
      origin: 'OFFICIAL',
    }));

    const mineSupports: MergedSupportItem[] = privates.map((p) => ({
      id: p.id,
      key: `mine-${p.id}`,
      titleAr: p.titleAr,
      bodyAr: p.bodyAr,
      origin: 'MINE',
      suggestionStatus: p.suggestionStatus,
    }));

    return {
      id: diag.id,
      categoryId: diag.categoryId ?? null,
      categoryAr: diag.categoryAr,
      titleAr: diag.titleAr,
      descriptionAr: diag.descriptionAr,
      version: diag.version,
      supports: [...officialSupports, ...mineSupports],
      supportStudents: resources?.supportStudents ?? [],
      supportCounselors: resources?.supportCounselors ?? [],
      requiredProcedures: resources?.requiredProcedures ?? [],
      directionSheds: resources?.directionSheds ?? [],
    };
  }

  toSupportDto(sup: AdviserSupportRow): AdviserSupportDto {
    return {
      id: sup.id,
      adviserId: sup.adviserId,
      diagnosisId: sup.diagnosisId,
      titleAr: sup.titleAr,
      bodyAr: sup.bodyAr,
      suggestedAt: sup.suggestedAt ? sup.suggestedAt.toISOString() : null,
      suggestionStatus: sup.suggestionStatus,
      createdAt: sup.createdAt.toISOString(),
    };
  }
}
