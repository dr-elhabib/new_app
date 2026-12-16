import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  buildPastSchoolingReport,
  calculatePastSchooling,
  ErrorCode,
  formatRule,
  type GroupView,
  type InterviewView,
  pastSchoolingReadiness,
  type PastSchoolingInput,
  type PastSchoolingReportClassMeta,
  type PastSchoolingReportView,
  type PastSchoolingResponse,
  type PastSchoolingResult,
  type ResolvedRule,
  readinessBlocks,
  type RuleTarget,
  SchoolType,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { SchoolYearService } from '../../access/school-year.service';
import { DiagnosesService } from '../../casework/diagnoses.service';
import { GroupsService } from '../../casework/groups.service';
import { InterviewsService } from '../../casework/interviews.service';
import { AppEvents } from '../../common/events.service';
import { DomainEvent } from '../../common/events.types';
import { UnitOfWork } from '../../db/unit-of-work';
import { AnalysisCompletionsRepository } from '../analysis-completions.repository';
import { RulesService } from '../rules.service';
import { PastSchoolingRepository } from './past-schooling.repository';

const ANALYSIS = 'PAST_SCHOOLING';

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
    private readonly uow: UnitOfWork,
    private readonly repo: PastSchoolingRepository,
    private readonly years: SchoolYearService,
    private readonly rules: RulesService,
    private readonly diagnoses: DiagnosesService,
    private readonly groups: GroupsService,
    private readonly interviews: InterviewsService,
    private readonly completions: AnalysisCompletionsRepository,
    private readonly events: AppEvents,
  ) {}

  async get(
    scope: OwnerScope,
    q?: string,
    run = false,
  ): Promise<PastSchoolingResponse & { resolved?: ResolvedRule[] }> {
    if (scope.readOnly) {
      return { readiness: [{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }], result: null };
    }

    const previousYearId = await this.years.previousYearId(scope.yearId);
    const schoolType = await this.repo.findAdviserSchoolType(this.repo.executor, scope.adviserId);
    const [ruleRows, names] = await Promise.all([
      this.rules.activeFor(ANALYSIS, schoolType),
      this.rules.subjectNamesAr(),
    ]);

    const rulesText = ruleRows.map((r) => ({
      id: r.id,
      target: r.target as RuleTarget,
      textAr: formatRule(r, names),
      diagnosisId: r.diagnosisId,
      proposeGroup: r.proposeGroup,
    }));

    if (!previousYearId) {
      return {
        readiness: pastSchoolingReadiness({
          hasPreviousYear: false,
          currentStudents: 0,
          lastYearGrades: 0,
          studentsWithoutData: 0,
          professorAssignments: 0,
          rules: ruleRows.length,
        }),
        result: null,
        rules: rulesText,
      };
    }

    const current = await this.repo.listCurrentActiveStudents(this.repo.executor, scope);
    const ids = current.map((s) => s.id);
    const marks = await this.repo.listMarksForYear(
      this.repo.executor,
      scope.adviserId,
      previousYearId,
      ids,
    );

    if (marks.length === 0) {
      return {
        readiness: pastSchoolingReadiness({
          hasPreviousYear: true,
          currentStudents: ids.length,
          lastYearGrades: 0,
          studentsWithoutData: ids.length,
          professorAssignments: 0,
          rules: ruleRows.length,
        }),
        result: null,
        rules: rulesText,
      };
    }

    const marksByStudentAndSubject = new Map<number, Map<string, Array<number | null>>>();
    for (const m of marks) {
      const studentMap =
        marksByStudentAndSubject.get(m.studentId) ?? new Map<string, Array<number | null>>();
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
        studentRecord[subject] =
          numericMarks.length === 0
            ? null
            : Math.round((numericMarks.reduce((a, b) => a + b, 0) / numericMarks.length) * 100) /
              100;
      }
      marksByStudent.set(studentId, studentRecord);
    }

    const professorClasses = await this.repo.listProfessorClasses(
      this.repo.executor,
      scope,
      previousYearId,
      ids,
    );

    const readiness = pastSchoolingReadiness({
      hasPreviousYear: true,
      currentStudents: ids.length,
      lastYearGrades: marks.length,
      studentsWithoutData: ids.filter((id) => !marksByStudent.has(id)).length,
      professorAssignments: professorClasses.length,
      rules: ruleRows.length,
    });
    if (readinessBlocks(readiness)) return { readiness, result: null, rules: rulesText };

    if (!run) {
      const [stored, createdGroups] = await Promise.all([
        this.repo.loadSnapshot(this.repo.executor, scope),
        this.groups.findCreatedBySourceRef(scope, `${ANALYSIS}:${scope.yearId}`),
      ]);
      if (!stored) return { readiness, result: null, rules: rulesText };
      return {
        readiness,
        result: filterFindings(stored.result, q),
        computedAt: stored.computedAt.toISOString(),
        rules: rulesText,
        createdGroups,
        resolved: stored.resolved,
      };
    }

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
      classes: [...classMap.values()].map((c) => ({
        id: c.classId,
        code: c.code,
        level: c.level,
        stream: c.stream,
      })),
      students: current.map((s) => ({
        id: s.id,
        nameAr: s.nameAr,
        classId: s.classId,
        marks: marksByStudent.get(s.id) ?? {},
      })),
      professorClasses,
    };
    const calculated = calculatePastSchooling(input, resolved);

    const computedAt = new Date();
    await this.uow.execute(async (tx) => {
      await this.repo.saveSnapshot(tx, scope, computedAt, {
        result: calculated,
        resolved,
      });
      await this.completions.upsertCompletion(tx, scope, AnalysisCode.PAST_SCHOOLING, null);
    });

    await this.events.emitDomain(DomainEvent.ANALYSIS_SAVED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      analysisCode: AnalysisCode.PAST_SCHOOLING,
      term: null,
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/analyses',
    });

    const createdGroups = await this.groups.findCreatedBySourceRef(scope, `${ANALYSIS}:${scope.yearId}`);
    return {
      readiness,
      result: filterFindings(calculated, q),
      computedAt: computedAt.toISOString(),
      rules: rulesText,
      createdGroups,
      resolved,
    };
  }

  async getReport(scope: OwnerScope): Promise<PastSchoolingReportView> {
    const [previousYearId, rawSchoolType, subjectNamesAr, current] = await Promise.all([
      this.years.previousYearId(scope.yearId),
      this.repo.findAdviserSchoolType(this.repo.executor, scope.adviserId),
      this.rules.subjectNamesAr(),
      this.repo.listCurrentActiveStudentsWithLabels(this.repo.executor, scope),
    ]);

    const schoolType =
      rawSchoolType === SchoolType.SECONDARY
        ? SchoolType.SECONDARY
        : rawSchoolType === SchoolType.PRIMARY
          ? SchoolType.PRIMARY
          : SchoolType.MIDDLE;

    const ids = current.map((s) => s.id);
    const marks =
      previousYearId && ids.length > 0
        ? await this.repo.listMarksForYear(this.repo.executor, scope.adviserId, previousYearId, ids)
        : [];

    const marksByStudentAndSubject = new Map<number, Map<string, Array<number | null>>>();
    for (const m of marks) {
      const studentMap =
        marksByStudentAndSubject.get(m.studentId) ?? new Map<string, Array<number | null>>();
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
        studentRecord[subject] =
          numericMarks.length === 0
            ? null
            : Math.round((numericMarks.reduce((a, b) => a + b, 0) / numericMarks.length) * 100) /
              100;
      }
      marksByStudent.set(studentId, studentRecord);
    }

    const stored = await this.repo.loadSnapshot(this.repo.executor, scope);
    let result: PastSchoolingResult | null = stored?.result ?? null;
    let resolved: ResolvedRule[] = stored?.resolved ?? [];
    let computedAt: string | null = stored?.computedAt ? stored.computedAt.toISOString() : null;

    if (!stored && !scope.readOnly && previousYearId && marks.length > 0) {
      const loaded = await this.get(scope, undefined, true);
      result = loaded.result;
      resolved = loaded.resolved ?? [];
      computedAt = loaded.computedAt ?? null;
    }

    const classMap = new Map<number, PastSchoolingReportClassMeta>();
    for (const c of current) {
      if (!classMap.has(c.classId)) {
        classMap.set(c.classId, {
          id: c.classId,
          code: c.code,
          level: c.level,
          levelNameAr: c.levelNameAr,
          levelOrder: c.levelOrder,
          stream: c.stream,
          streamNameAr: c.streamNameAr,
        });
      }
    }

    return buildPastSchoolingReport({
      schoolType,
      computedAt,
      subjectNamesAr,
      classes: [...classMap.values()],
      students: current.map((s) => ({
        id: s.id,
        nameAr: s.nameAr,
        classId: s.classId,
        marks: marksByStudent.get(s.id) ?? {},
      })),
      result,
      resolvedRules: resolved,
    });
  }

  /** Reads the already-saved past-schooling snapshot without triggering a new run. */
  async storedOnly(
    scope: OwnerScope,
  ): Promise<{ result: PastSchoolingResult | null; resolved: ResolvedRule[] }> {
    const stored = await this.repo.loadSnapshot(this.repo.executor, scope);
    return stored ? { result: stored.result, resolved: stored.resolved } : { result: null, resolved: [] };
  }

  async storedOrComputed(
    scope: OwnerScope,
  ): Promise<{ result: PastSchoolingResult | null; resolved: ResolvedRule[] }> {
    const stored = await this.repo.loadSnapshot(this.repo.executor, scope);
    if (stored) return { result: stored.result, resolved: stored.resolved };
    const { result = null, resolved = [] } = await this.get(scope, undefined, true);
    return { result, resolved };
  }

  async acceptGroup(scope: OwnerScope, ruleId: number): Promise<GroupView> {
    const { result, resolved } = await this.storedOrComputed(scope);
    const proposal = result?.proposedGroups.find((g) => g.ruleId === ruleId);
    if (!proposal || !resolved) throw new AppError(ErrorCode.NOT_FOUND);

    const groupId = await this.uow.execute(async (tx) => {
      const id = await this.groups.upsertForRule(tx, scope, {
        sourceRef: `${ANALYSIS}:${scope.yearId}`,
        ruleKey: String(ruleId),
        nameAr: proposal.nameAr,
        studentIds: proposal.studentIds,
      });
      await this.repo.setGroupDiagnosis(tx, id, proposal.diagnosisId);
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

  async planInterview(scope: OwnerScope, ruleId: number, studentId: number): Promise<InterviewView> {
    const { result, resolved } = await this.storedOrComputed(scope);
    const matched = result?.findings.some(
      (f) => f.ruleId === ruleId && f.target.kind === 'STUDENT' && f.target.id === studentId,
    );
    const rule = resolved?.find((r) => r.id === ruleId);
    if (!matched || !rule) throw new AppError(ErrorCode.NOT_FOUND);
    return this.interviews.create(scope, {
      kind: 'INDIVIDUAL',
      studentId,
      diagnosisId: rule.diagnosis.id,
    });
  }
}
