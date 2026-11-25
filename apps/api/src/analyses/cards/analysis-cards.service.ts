import { Injectable } from '@nestjs/common';
import {
  AppError,
  type CardComputeInput,
  type CardSnapshotResponse,
  calculateAnalysisCards,
  ErrorCode,
  type Finding,
  formatClassCodeAr,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { SchoolYearService } from '../../access/school-year.service';
import { PastSchoolingService } from '../past-schooling/past-schooling.service';
import { AnalysisCardsRepository } from './analysis-cards.repository';

type Term = 'T1' | 'T2' | 'T3';
const TERMS: Term[] = ['T1', 'T2', 'T3'];

/** Six-scope analysis cards: computed on request, stored as one snapshot per adviser + year. */
@Injectable()
export class AnalysisCardsService {
  constructor(
    private readonly repo: AnalysisCardsRepository,
    private readonly pastSchooling: PastSchoolingService,
    private readonly years: SchoolYearService,
  ) {}

  async compute(scope: OwnerScope): Promise<CardSnapshotResponse> {
    if (scope.readOnly) throw new AppError(ErrorCode.YEAR_READ_ONLY);
    const input = await this.buildInput(scope);
    const computedAt = new Date().toISOString();
    const dataset = calculateAnalysisCards(input, computedAt);
    await this.repo.saveSnapshot(this.repo.executor, scope, new Date(computedAt), dataset);
    return { computedAt, dataset };
  }

  async get(scope: OwnerScope): Promise<CardSnapshotResponse> {
    const row = await this.repo.findSnapshot(this.repo.executor, scope);
    if (!row) return { computedAt: null, dataset: null };
    return { computedAt: row.computedAt.toISOString(), dataset: row.payload };
  }

  private async buildInput(scope: OwnerScope): Promise<CardComputeInput> {
    const [classRows, studentRows, previousYearId] = await Promise.all([
      this.repo.listClassesForYear(this.repo.executor, scope),
      this.repo.listActiveStudentsForYear(this.repo.executor, scope),
      this.years.previousYearId(scope.yearId),
    ]);

    const studentIds = studentRows.map((s) => s.id);
    const yearIds = previousYearId ? [scope.yearId, previousYearId] : [scope.yearId];

    const [gradeRows, [subjectRows, allLevels, allStreams], past] = await Promise.all([
      this.repo.listGradesForYears(this.repo.executor, scope.adviserId, studentIds, yearIds),
      this.repo.listReferenceMetadata(this.repo.executor),
      this.pastSchooling.storedOrComputed(scope),
    ]);

    const marks = new Map<number, Record<Term, Record<string, number | null>>>();
    const currentYearStudentIds = new Set<number>();

    for (const g of gradeRows) {
      if (g.schoolYearId === scope.yearId && TERMS.includes(g.term as Term)) {
        currentYearStudentIds.add(g.studentId);
        const m = marks.get(g.studentId) ?? { T1: {}, T2: {}, T3: {} };
        m[g.term as Term][g.subject] = g.isAbsent || g.mark === null ? null : Number(g.mark);
        marks.set(g.studentId, m);
      }
    }

    for (const g of gradeRows) {
      if (
        previousYearId &&
        g.schoolYearId === previousYearId &&
        !currentYearStudentIds.has(g.studentId) &&
        TERMS.includes(g.term as Term)
      ) {
        const m = marks.get(g.studentId) ?? { T1: {}, T2: {}, T3: {} };
        m[g.term as Term][g.subject] = g.isAbsent || g.mark === null ? null : Number(g.mark);
        marks.set(g.studentId, m);
      }
    }

    const levelByCode = new Map(allLevels.map((l) => [l.code, l]));
    const streamByCode = new Map(allStreams.map((s) => [s.code, s]));

    const findings: Finding[] = (past.result?.findings ?? []).map((f) => {
      if (f.target.kind === 'LEVEL') {
        const l = levelByCode.get(String(f.target.id));
        return l ? { ...f, target: { ...f.target, id: l.id, labelAr: l.nameAr } } : f;
      }
      if (f.target.kind === 'STREAM') {
        const s = streamByCode.get(String(f.target.id));
        return s ? { ...f, target: { ...f.target, id: s.id, labelAr: s.nameAr } } : f;
      }
      return f;
    });

    return {
      subjectNamesAr: Object.fromEntries(subjectRows.map((s) => [s.code, s.nameAr])),
      classes: classRows.map((c) => ({
        id: c.id,
        label: formatClassCodeAr(c.code),
        levelId: c.levelId,
        levelLabel: c.levelNameAr,
        specialtyId: c.specialtyId,
        specialtyLabel: c.streamNameAr ?? null,
        isSecondary: c.schoolType === 'SECONDARY',
      })),
      students: studentRows.map((s) => ({
        id: s.id,
        nameAr: s.nameAr,
        classId: s.classId,
        marksByTerm: marks.get(s.id) ?? { T1: {}, T2: {}, T3: {} },
      })),
      findings,
    };
  }
}
