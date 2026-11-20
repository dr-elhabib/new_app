import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type CardComputeInput,
  type CardSnapshotResponse,
  calculateAnalysisCards,
  ErrorCode,
  type Finding,
  formatClassCodeAr,
} from '@oriachad/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { OwnerScope } from '../../access/scope';
import { SchoolYearService } from '../../access/school-year.service';
import type { Database } from '../../db/client';
import { DB } from '../../db/db.module';
import {
  analysisCardSnapshots,
  classes,
  enrollments,
  grades,
  levels,
  streams,
  students,
  subjects,
} from '../../db/schema/index';
import { PastSchoolingService } from '../past-schooling/past-schooling.service';

type Term = 'T1' | 'T2' | 'T3';
const TERMS: Term[] = ['T1', 'T2', 'T3'];

/** Six-scope analysis cards: computed on request, stored as one snapshot per adviser + year. */
@Injectable()
export class AnalysisCardsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly pastSchooling: PastSchoolingService,
    private readonly years: SchoolYearService,
  ) {}

  async compute(scope: OwnerScope): Promise<CardSnapshotResponse> {
    // Only the current year is (re)computed; past years keep their stored snapshot.
    if (scope.readOnly) throw new AppError(ErrorCode.YEAR_READ_ONLY);
    const input = await this.buildInput(scope);
    const computedAt = new Date().toISOString();
    const dataset = calculateAnalysisCards(input, computedAt);
    const at = new Date(computedAt);
    await this.db
      .insert(analysisCardSnapshots)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, computedAt: at, payload: dataset })
      .onConflictDoUpdate({
        target: [analysisCardSnapshots.adviserId, analysisCardSnapshots.schoolYearId],
        set: { payload: dataset, computedAt: at },
      });
    return { computedAt, dataset };
  }

  async get(scope: OwnerScope): Promise<CardSnapshotResponse> {
    const [row] = await this.db
      .select({ computedAt: analysisCardSnapshots.computedAt, payload: analysisCardSnapshots.payload })
      .from(analysisCardSnapshots)
      .where(
        and(
          eq(analysisCardSnapshots.adviserId, scope.adviserId),
          eq(analysisCardSnapshots.schoolYearId, scope.yearId),
        ),
      );
    if (!row) return { computedAt: null, dataset: null };
    return { computedAt: row.computedAt.toISOString(), dataset: row.payload };
  }

  private async buildInput(scope: OwnerScope): Promise<CardComputeInput> {
    const classRows = await this.db
      .select({
        id: classes.id,
        code: classes.code,
        levelId: classes.levelId,
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        schoolType: levels.schoolType,
        specialtyId: classes.specialtyId,
        streamNameAr: streams.nameAr,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(and(eq(classes.adviserId, scope.adviserId), eq(classes.schoolYearId, scope.yearId)));

    const studentRows = await this.db
      .select({ id: students.id, nameAr: students.fullName, classId: enrollments.classId })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
        ),
      );

    const studentIds = studentRows.map((s) => s.id);
    const previousYearId = await this.years.previousYearId(scope.yearId);

    const gradeRows = studentIds.length
      ? await this.db
          .select({
            studentId: grades.studentId,
            schoolYearId: grades.schoolYearId,
            term: grades.term,
            subject: grades.subjectCode,
            mark: grades.mark,
            isAbsent: grades.isAbsent,
          })
          .from(grades)
          .where(
            and(
              eq(grades.adviserId, scope.adviserId),
              inArray(grades.studentId, studentIds),
              previousYearId
                ? inArray(grades.schoolYearId, [scope.yearId, previousYearId])
                : eq(grades.schoolYearId, scope.yearId),
            ),
          )
      : [];

    const marks = new Map<number, Record<Term, Record<string, number | null>>>();
    const currentYearStudentIds = new Set<number>();

    // 1. Current year marks take priority if present
    for (const g of gradeRows) {
      if (g.schoolYearId === scope.yearId && TERMS.includes(g.term as Term)) {
        currentYearStudentIds.add(g.studentId);
        const m = marks.get(g.studentId) ?? { T1: {}, T2: {}, T3: {} };
        m[g.term as Term][g.subject] = g.isAbsent || g.mark === null ? null : Number(g.mark);
        marks.set(g.studentId, m);
      }
    }

    // 2. If a student has no marks in current year, fall back to previous year grades
    // (Algerian orientation workflow: past schooling analysis is conducted in current year on previous year marks)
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

    const subjectRows = await this.db.select({ code: subjects.code, nameAr: subjects.nameAr }).from(subjects);

    // Resolve LEVEL / STREAM findings from codes to the numeric ids the producers key by.
    const allLevels = await this.db.select({ id: levels.id, code: levels.code, nameAr: levels.nameAr }).from(levels);
    const allStreams = await this.db.select({ id: streams.id, code: streams.code, nameAr: streams.nameAr }).from(streams);
    const levelByCode = new Map(allLevels.map((l) => [l.code, l]));
    const streamByCode = new Map(allStreams.map((s) => [s.code, s]));

    const past = await this.pastSchooling.storedOrComputed(scope);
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
