import { Injectable } from '@nestjs/common';
import {
  type AnalysisCardDataset,
  AppError,
  type CardComputeInput,
  type CardSnapshotResponse,
  calculateAnalysisCards,
  caseworkSummaryPart,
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

  /** Live interviews & follow-ups summary across all 6 scopes, even before analyses are computed. */
  async caseworkSummary(scope: OwnerScope): Promise<AnalysisCardDataset> {
    const [classRows, studentRows, [subjectRows], casework] = await Promise.all([
      this.repo.listClassesForYear(this.repo.executor, scope),
      this.repo.listActiveStudentsForYear(this.repo.executor, scope),
      this.repo.listReferenceMetadata(this.repo.executor),
      this.repo.listCaseworkForYear(this.repo.executor, scope),
    ]);

    const { interviews, followUps } = this.mapCasework(casework);
    const input: CardComputeInput = {
      subjectNamesAr: Object.fromEntries(subjectRows.map((s) => [s.code, s.nameAr])),
      classes: classRows.map((c) => ({
        id: c.id,
        label: formatClassCodeAr(c.code),
        levelId: c.levelId,
        levelLabel: c.levelNameAr,
        streamId: c.streamId,
        streamLabel: c.streamNameAr ?? null,
        isSecondary: c.schoolType === 'SECONDARY',
      })),
      students: studentRows.map((s) => ({
        id: s.id,
        nameAr: s.nameAr,
        classId: s.classId,
        marksByTerm: { T1: {}, T2: {}, T3: {} },
      })),
      findings: [],
      interviews,
      followUps,
    };

    const produced = caseworkSummaryPart.produce(input);
    const classById = new Map(input.classes.map((c) => [c.id, c]));
    const studentById = new Map(input.students.map((s) => [s.id, s]));

    const toCards = <K extends string | number>(
      parts: Record<string, (typeof produced.establishment)> | undefined,
      labelOf: (key: K) => string | undefined,
      metaOf?: (key: K) => { classId?: number; classLabel?: string } | undefined,
    ) => {
      const out: Record<string, AnalysisCardDataset['establishment']> = {};
      for (const [k, part] of Object.entries(parts ?? {})) {
        if (!part) continue;
        const key = (typeof labelOf === 'function' ? (Number.isNaN(Number(k)) ? k : Number(k)) : k) as K;
        out[k] = {
          label: labelOf(key) ?? k,
          ...(metaOf ? metaOf(key) : {}),
          parts: [part],
        };
      }
      return out;
    };

    return {
      computedAt: new Date().toISOString(),
      students: toCards<number>(
        produced.students as Record<string, typeof produced.establishment>,
        (id) => studentById.get(id)?.nameAr,
        (id) => {
          const st = studentById.get(id);
          return st ? { classId: st.classId, classLabel: classById.get(st.classId)?.label } : undefined;
        },
      ) as AnalysisCardDataset['students'],
      classes: toCards<number>(
        produced.classes as Record<string, typeof produced.establishment>,
        (id) => classById.get(id)?.label,
      ) as AnalysisCardDataset['classes'],
      levels: toCards<number>(
        produced.levels as Record<string, typeof produced.establishment>,
        (id) => input.classes.find((c) => c.levelId === id)?.levelLabel,
      ) as AnalysisCardDataset['levels'],
      subjects: toCards<string>(
        produced.subjects as Record<string, typeof produced.establishment>,
        (code) => input.subjectNamesAr[code] ?? code,
      ),
      streams: toCards<number>(
        produced.streams as Record<string, typeof produced.establishment>,
        (id) => input.classes.find((c) => c.streamId === id)?.streamLabel ?? undefined,
      ) as AnalysisCardDataset['streams'],
      establishment: {
        label: 'المؤسسة',
        parts: produced.establishment ? [produced.establishment] : [],
      },
    };
  }

  private mapCasework(casework: Awaited<ReturnType<AnalysisCardsRepository['listCaseworkForYear']>>) {
    const attendanceByInterview = new Map<number, number[]>();
    for (const a of casework.attendanceRows) {
      const list = attendanceByInterview.get(a.interviewId) ?? [];
      list.push(a.studentId);
      attendanceByInterview.set(a.interviewId, list);
    }
    const membersByGroup = new Map<number, number[]>();
    for (const m of casework.groupMemberRows) {
      const list = membersByGroup.get(m.groupId) ?? [];
      list.push(m.studentId);
      membersByGroup.set(m.groupId, list);
    }

    const resolveStudentIds = (
      studentId: number | null,
      groupId: number | null,
      extraIds: number[] = [],
    ): number[] => {
      const ids = new Set<number>(extraIds);
      if (studentId !== null) ids.add(studentId);
      if (groupId !== null) {
        for (const sid of membersByGroup.get(groupId) ?? []) ids.add(sid);
      }
      return [...ids];
    };

    return {
      interviews: casework.interviewRows.map((iv) => ({
        id: iv.id,
        status: iv.status,
        studentIds: resolveStudentIds(
          iv.studentId,
          iv.groupId,
          attendanceByInterview.get(iv.id) ?? [],
        ),
      })),
      followUps: casework.followUpRows.map((fu) => ({
        id: fu.id,
        status: fu.status,
        studentIds: resolveStudentIds(fu.studentId, fu.groupId),
      })),
    };
  }

  private async buildInput(scope: OwnerScope): Promise<CardComputeInput> {
    const [classRows, studentRows, previousYearId] = await Promise.all([
      this.repo.listClassesForYear(this.repo.executor, scope),
      this.repo.listActiveStudentsForYear(this.repo.executor, scope),
      this.years.previousYearId(scope.yearId),
    ]);

    const studentIds = studentRows.map((s) => s.id);
    const yearIds = previousYearId ? [scope.yearId, previousYearId] : [scope.yearId];

    const [gradeRows, [subjectRows, allLevels, allStreams], past, casework, termResults, orientation, progressive, organization] = await Promise.all([
      this.repo.listGradesForYears(this.repo.executor, scope.adviserId, studentIds, yearIds),
      this.repo.listReferenceMetadata(this.repo.executor),
      this.pastSchooling.storedOnly(scope),
      this.repo.listCaseworkForYear(this.repo.executor, scope),
      this.repo.listTermResults(this.repo.executor, scope),
      this.repo.listOrientationResults(this.repo.executor, scope),
      this.repo.listProgressiveResults(this.repo.executor, scope),
      this.repo.listOrganizationResults(this.repo.executor, scope),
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

    const { interviews, followUps } = this.mapCasework(casework);

    return {
      subjectNamesAr: Object.fromEntries(subjectRows.map((s) => [s.code, s.nameAr])),
      classes: classRows.map((c) => ({
        id: c.id,
        label: formatClassCodeAr(c.code),
        levelId: c.levelId,
        levelLabel: c.levelNameAr,
        streamId: c.streamId,
        streamLabel: c.streamNameAr ?? null,
        isSecondary: c.schoolType === 'SECONDARY',
      })),
      students: studentRows.map((s) => ({
        id: s.id,
        nameAr: s.nameAr,
        classId: s.classId,
        marksByTerm: marks.get(s.id) ?? { T1: {}, T2: {}, T3: {} },
      })),
      findings,
      termResults,
      orientation,
      progressive,
      organization,
      interviews,
      followUps,
    };
  }
}
