import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  calculatePastSchooling,
  ErrorCode,
  formatRule,
  type GroupView,
  type InterviewView,
  pastSchoolingReadiness,
  type PastSchoolingInput,
  type PastSchoolingResponse,
  type PastSchoolingResult,
  type ResolvedRule,
  readinessBlocks,
  type RuleTarget,
} from '@oriachad/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { OwnerScope } from '../../access/scope';
import { SchoolYearService } from '../../access/school-year.service';
import { DiagnosesService } from '../../casework/diagnoses.service';
import { GroupsService } from '../../casework/groups.service';
import { InterviewsService } from '../../casework/interviews.service';
import type { Database } from '../../db/client';
import { DB } from '../../db/db.module';
import {
  classes,
  levels,
  streams,
  enrollments,
  grades,
  guidanceGroups,
  pastSchoolingSnapshots,
  professorAssignments,
  professors,
  students,
  users,
} from '../../db/schema/index';
import { RulesService } from '../rules.service';

const ANALYSIS = 'PAST_SCHOOLING';

/** Narrows the findings list to the search needle (the stored result is kept intact). */
function filterFindings(result: PastSchoolingResult, q?: string): PastSchoolingResult {
  const needle = q?.trim().toLowerCase();
  if (!needle) return result;
  return {
    ...result,
    findings: result.findings.filter(
      (f) =>
        f.target.labelAr.toLowerCase().includes(needle) ||
        f.diagnosis.titleAr.toLowerCase().includes(needle) ||
        f.whyAr.toLowerCase().includes(needle),
    ),
  };
}

/** Past schooling (2.26): this year's students checked on last year's annual marks. Calculated on request. */
@Injectable()
export class PastSchoolingService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly years: SchoolYearService,
    private readonly rules: RulesService,
    private readonly diagnoses: DiagnosesService,
    private readonly groups: GroupsService,
    private readonly interviews: InterviewsService,
  ) {}

  async get(
    scope: OwnerScope,
    q?: string,
    run = false,
  ): Promise<PastSchoolingResponse & { resolved?: ResolvedRule[] }> {
    // Past years are history only (decision 0.14); saved results arrive with 3.4.
    if (scope.readOnly) return { readiness: [{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }], result: null };

    const previousYearId = await this.years.previousYearId(scope.yearId);
    const [adviser] = await this.db
      .select({ schoolType: users.schoolType })
      .from(users)
      .where(eq(users.id, scope.adviserId));
    const ruleRows = await this.rules.activeFor(ANALYSIS, adviser?.schoolType ?? null);

    const names = await this.rules.subjectNamesAr();
    const rulesText = ruleRows.map((r) => ({
      id: r.id,
      target: r.target as RuleTarget,
      textAr: formatRule(r, names),
      diagnosisId: r.diagnosisId,
      proposeGroup: r.proposeGroup,
    }));

    // If there is no previous year for this school year, do not execute past schooling analysis
    if (!previousYearId) {
      const readiness = pastSchoolingReadiness({
        hasPreviousYear: false,
        currentStudents: 0,
        lastYearGrades: 0,
        studentsWithoutData: 0,
        professorAssignments: 0,
        rules: ruleRows.length,
      });
      return { readiness, result: null, rules: rulesText };
    }

    const current = await this.db
      .select({
        id: students.id,
        nameAr: students.fullName,
        classId: classes.id,
        code: classes.code,
        level: levels.code,
        stream: streams.code,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
        ),
      );
    const ids = current.map((s) => s.id);

    const marks = ids.length
      ? await this.db
          .select({ studentId: grades.studentId, subject: grades.subjectCode, mark: grades.mark })
          .from(grades)
          .where(
            and(
              eq(grades.adviserId, scope.adviserId),
              eq(grades.schoolYearId, previousYearId),
              inArray(grades.studentId, ids),
            ),
          )
      : [];

    // If there are no previous year marks, do not execute past schooling analysis
    if (marks.length === 0) {
      const readiness = pastSchoolingReadiness({
        hasPreviousYear: true,
        currentStudents: ids.length,
        lastYearGrades: 0,
        studentsWithoutData: ids.length,
        professorAssignments: 0,
        rules: ruleRows.length,
      });
      return { readiness, result: null, rules: rulesText };
    }
    const marksByStudentAndSubject = new Map<number, Map<string, Array<number | null>>>();
    for (const m of marks) {
      const studentMap = marksByStudentAndSubject.get(m.studentId) ?? new Map<string, Array<number | null>>();
      const subjectMarks = studentMap.get(m.subject) ?? [];
      subjectMarks.push(m.mark === null ? null : Number(m.mark));
      studentMap.set(m.subject, subjectMarks);
      marksByStudentAndSubject.set(m.studentId, studentMap);
    }

    const marksByStudent = new Map<number, Record<string, number | null>>();
    for (const [studentId, subjectMap] of marksByStudentAndSubject) {
      const studentRecord: Record<string, number | null> = {};
      for (const [subject, valList] of subjectMap) {
        const numericMarks = valList.filter((v): v is number => v !== null);
        if (numericMarks.length === 0) {
          studentRecord[subject] = null;
        } else {
          const avg = numericMarks.reduce((a, b) => a + b, 0) / numericMarks.length;
          studentRecord[subject] = Math.round(avg * 100) / 100;
        }
      }
      marksByStudent.set(studentId, studentRecord);
    }

    const professorClasses = ids.length ? await this.professorClasses(scope, previousYearId, ids) : [];

    const readiness = pastSchoolingReadiness({
      hasPreviousYear: previousYearId !== null,
      currentStudents: ids.length,
      lastYearGrades: marks.length,
      studentsWithoutData: ids.filter((id) => !marksByStudent.has(id)).length,
      professorAssignments: professorClasses.length,
      rules: ruleRows.length,
    });
    if (readinessBlocks(readiness)) return { readiness, result: null, rules: rulesText };

    // Not an explicit run: serve the last stored result (3.4) instead of recomputing.
    if (!run) {
      const stored = await this.loadSnapshot(scope);
      if (!stored) return { readiness, result: null, rules: rulesText };
      return {
        readiness,
        result: filterFindings(stored.result, q),
        computedAt: stored.computedAt.toISOString(),
        rules: rulesText,
        resolved: stored.resolved,
      };
    }

    // Resolve each rule's diagnosis snapshot, fetching each distinct diagnosis only once (rules may share one).
    const snapshots = new Map<number, ResolvedRule['diagnosis']>();
    for (const id of new Set(ruleRows.map((r) => r.diagnosisId))) {
      snapshots.set(id, await this.diagnoses.snapshot(id));
    }
    const resolved: ResolvedRule[] = ruleRows.map((r) => ({
      id: r.id,
      target: r.target as RuleTarget,
      combine: r.combine,
      conditions: r.conditions,
      proposeGroup: r.proposeGroup,
      diagnosis: snapshots.get(r.diagnosisId)!,
    }));

    const classMap = new Map(current.map((c) => [c.classId, c]));
    const input: PastSchoolingInput = {
      subjectNamesAr: names,
      classes: [...classMap.values()].map((c) => ({ id: c.classId, code: c.code, level: c.level, stream: c.stream })),
      students: current.map((s) => ({
        id: s.id,
        nameAr: s.nameAr,
        classId: s.classId,
        marks: marksByStudent.get(s.id) ?? {},
      })),
      professorClasses,
    };
    const calculated = calculatePastSchooling(input, resolved);

    // Persist the full (unfiltered) run so page loads and accept/plan actions reuse it (3.4).
    const computedAt = new Date();
    await this.db
      .insert(pastSchoolingSnapshots)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        computedAt,
        payload: { result: calculated, resolved },
      })
      .onConflictDoUpdate({
        target: [pastSchoolingSnapshots.adviserId, pastSchoolingSnapshots.schoolYearId],
        set: { payload: { result: calculated, resolved }, computedAt },
      });

    return {
      readiness,
      result: filterFindings(calculated, q),
      computedAt: computedAt.toISOString(),
      rules: rulesText,
      resolved,
    };
  }

  /** The last stored run for this adviser + year, or null when none has been computed yet. */
  private async loadSnapshot(
    scope: OwnerScope,
  ): Promise<{ result: PastSchoolingResult; resolved: ResolvedRule[]; computedAt: Date } | null> {
    const [row] = await this.db
      .select({ computedAt: pastSchoolingSnapshots.computedAt, payload: pastSchoolingSnapshots.payload })
      .from(pastSchoolingSnapshots)
      .where(
        and(
          eq(pastSchoolingSnapshots.adviserId, scope.adviserId),
          eq(pastSchoolingSnapshots.schoolYearId, scope.yearId),
        ),
      );
    if (!row) return null;
    return { result: row.payload.result, resolved: row.payload.resolved, computedAt: row.computedAt };
  }

  /** The stored run, computing and saving one first if none exists. Used by accept/plan and the cards builder. */
  async storedOrComputed(scope: OwnerScope): Promise<{ result: PastSchoolingResult | null; resolved: ResolvedRule[] }> {
    const stored = await this.loadSnapshot(scope);
    if (stored) return { result: stored.result, resolved: stored.resolved };
    const { result = null, resolved = [] } = await this.get(scope, undefined, true);
    return { result, resolved };
  }

  /** Creates (or returns) the group a rule proposes, with its diagnosis; one group per rule (bug 3). */
  async acceptGroup(scope: OwnerScope, ruleId: number): Promise<GroupView> {
    const { result, resolved } = await this.storedOrComputed(scope);
    const proposal = result?.proposedGroups.find((g) => g.ruleId === ruleId);
    if (!proposal || !resolved) throw new AppError(ErrorCode.NOT_FOUND);
    const groupId = await this.db.transaction(async (tx) => {
      const id = await this.groups.upsertForRule(tx, scope, {
        sourceRef: `${ANALYSIS}:${scope.yearId}`,
        ruleKey: String(ruleId),
        nameAr: proposal.nameAr,
        studentIds: proposal.studentIds,
      });
      await tx
        .update(guidanceGroups)
        .set({ diagnosisId: proposal.diagnosisId })
        .where(eq(guidanceGroups.id, id));
      return id;
    });
    return this.groups.get(scope, groupId);
  }

  /** A new interview for a matched student, with the rule's diagnosis already filled in. */
  async planInterview(scope: OwnerScope, ruleId: number, studentId: number): Promise<InterviewView> {
    const { result, resolved } = await this.storedOrComputed(scope);
    const matched = result?.findings.some(
      (f) => f.ruleId === ruleId && f.target.kind === 'STUDENT' && f.target.id === studentId,
    );
    const rule = resolved?.find((r) => r.id === ruleId);
    if (!matched || !rule) throw new AppError(ErrorCode.NOT_FOUND);
    return this.interviews.create(scope, { kind: 'INDIVIDUAL', studentId, diagnosisId: rule.diagnosis.id });
  }

  /** Last year's professors of these students, each with the students of their own classes. */
  private async professorClasses(scope: OwnerScope, previousYearId: number, ids: number[]) {
    const rows = await this.db
      .select({
        professorId: professors.id,
        nameAr: professors.fullName,
        subjectCode: professorAssignments.subjectCode,
        studentId: enrollments.studentId,
      })
      .from(professorAssignments)
      .innerJoin(professors, eq(professors.id, professorAssignments.professorId))
      .innerJoin(
        enrollments,
        and(eq(enrollments.classId, professorAssignments.classId), eq(enrollments.schoolYearId, previousYearId)),
      )
      .where(
        and(
          eq(professorAssignments.schoolYearId, previousYearId),
          eq(professors.adviserId, scope.adviserId),
          inArray(enrollments.studentId, ids),
        ),
      );
    const byKey = new Map<string, PastSchoolingInput['professorClasses'][number]>();
    for (const r of rows) {
      const key = `${r.professorId}:${r.subjectCode}`;
      const entry = byKey.get(key) ?? { professorId: r.professorId, nameAr: r.nameAr, subjectCode: r.subjectCode, studentIds: [] };
      entry.studentIds.push(r.studentId);
      byKey.set(key, entry);
    }
    return [...byKey.values()];
  }
}

