import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  evaluateProgressiveStation,
  formatRule,
  type ProgressiveOrientationInput,
  type ProgressivePoint,
  progressiveReadiness,
  type ProgressiveReadinessCode,
  type ProgressiveReadinessItem,
  type ProgressiveStation,
  type ProgressiveStudentInput,
  type ProgressiveWorkspaceResponse,
  type ResolvedRule,
  type RuleTarget,
  ruleLabelOptions,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { RulesService } from '../../analyses/rules.service';
import { DiagnosesService } from '../../casework/diagnoses.service';
import type { Executor } from '../../db/client';
import { type ProgressiveRawStudentRow, ProgressiveRepository } from './progressive.repository';

export type ProgressiveWorkspaceRule = ProgressiveWorkspaceResponse['rules'][number];

export interface LiveProgressiveInputs {
  input: ProgressiveOrientationInput | null;
  readiness: ProgressiveReadinessItem<ProgressiveReadinessCode>[];
  rules: ProgressiveWorkspaceRule[];
  inputsVersion: Date;
}

@Injectable()
export class ProgressiveInputsService {
  constructor(
    private readonly repo: ProgressiveRepository,
    private readonly rulesService: RulesService,
    private readonly diagnoses: DiagnosesService,
  ) {}

  async load(
    executor: Executor,
    scope: OwnerScope,
    station: ProgressiveStation,
  ): Promise<LiveProgressiveInputs> {
    const [schoolType, startYear, studentRows, options, profiles, curriculum, subjectNamesAr, desireChanges, changedAt] =
      await Promise.all([
        this.repo.findSchoolType(executor, scope.adviserId),
        this.repo.findSchoolYearStartYear(executor, scope.yearId),
        this.repo.listOrientationStudents(executor, scope),
        this.repo.listOptions(executor),
        this.repo.listProfiles(executor),
        this.repo.curriculumByLevelAndStream(executor),
        this.rulesService.subjectNamesAr(),
        this.repo.listDesireChanges(executor, scope),
        this.repo.inputsChangedAt(executor, scope, station),
      ]);

    const ids = studentRows.map((s) => s.id);
    const [marks, averages, desires, ruleRows] = await Promise.all([
      this.repo.listMarks(executor, scope, ids, station),
      this.repo.listTermAverages(executor, scope, ids, station),
      this.repo.listDesires(executor, scope, ids),
      this.rulesService.activeFor(AnalysisCode.PROGRESSIVE_ORIENTATION, schoolType),
    ]);

    const resolvedRules = await this.resolveRules(ruleRows);
    const students = this.buildStudents(studentRows, marks, averages, desires);

    const hasGrades = marks.length > 0 || averages.length > 0;
    const hasProfiles = profiles.length > 0;
    const hasDesires = desires.length > 0;

    const hasT1Data = (s: ProgressiveStudentInput) =>
      Object.keys(s.marks.T1 ?? {}).length > 0 || s.storedAverages.T1 !== undefined;
    const anyT1 = students.some(hasT1Data);
    const arrivals =
      station === 'T1T2' && anyT1
        ? students.filter((s) => !hasT1Data(s)).map((s) => s.nameAr)
        : [];

    const readiness = progressiveReadiness({
      station,
      studentsCount: students.length,
      hasGrades,
      hasProfiles,
      hasDesires,
      rulesCount: resolvedRules.length,
      arrivals,
      departures: [],
    });

    const blocking = readiness.some((r) => r.level === 'BLOCKING');
    const yearStart = startYear ?? new Date().getFullYear();
    const nowIso = new Date().toISOString();

    let input: ProgressiveOrientationInput | null = null;
    if (!blocking) {
      const current: ProgressivePoint = evaluateProgressiveStation({
        station,
        schoolYearStartYear: yearStart,
        generatedAt: nowIso,
        subjectNamesAr,
        curriculum,
        options,
        profiles,
        students,
      });

      const previous: ProgressivePoint | null =
        station === 'T1T2' && anyT1
          ? evaluateProgressiveStation({
              station: 'T1',
              schoolYearStartYear: yearStart,
              generatedAt: nowIso,
              subjectNamesAr,
              curriculum,
              options,
              profiles,
              students: students.filter(hasT1Data),
            })
          : null;

      input = {
        station,
        current,
        previous,
        desireChanges,
        rules: resolvedRules,
        subjectNamesAr,
      };
    }

    const labelOpts = ruleLabelOptions(AnalysisCode.PROGRESSIVE_ORIENTATION);
    const rules: ProgressiveWorkspaceRule[] = resolvedRules.map((r) => ({
      id: r.id,
      target: r.target,
      textAr: formatRule({ combine: r.combine, conditions: r.conditions }, subjectNamesAr, labelOpts),
      diagnosisId: r.diagnosis.id,
      proposeGroup: r.proposeGroup,
    }));

    return {
      input,
      readiness,
      rules,
      inputsVersion: changedAt ?? new Date(0),
    };
  }

  private buildStudents(
    rows: ProgressiveRawStudentRow[],
    marks: Array<{ studentId: number; term: string; subjectCode: string; mark: string | null; isAbsent: boolean }>,
    averages: Array<{ studentId: number; term: string; value: number; source: string }>,
    desires: Array<{ studentId: number; rank: number; optionId: number }>,
  ): ProgressiveStudentInput[] {
    const marksByStudent = new Map<number, ProgressiveStudentInput['marks']>();
    for (const m of marks) {
      if (m.term !== 'T1' && m.term !== 'T2') continue;
      const entry = marksByStudent.get(m.studentId) ?? {};
      const termMarks = (entry[m.term] ??= {});
      termMarks[m.subjectCode] = m.isAbsent || m.mark === null ? null : Number(m.mark);
      marksByStudent.set(m.studentId, entry);
    }

    const avgByStudent = new Map<number, ProgressiveStudentInput['storedAverages']>();
    for (const a of averages) {
      if (a.term !== 'T1' && a.term !== 'T2') continue;
      const entry = avgByStudent.get(a.studentId) ?? {};
      entry[a.term] = { average: a.value, source: a.source };
      avgByStudent.set(a.studentId, entry);
    }

    const wishesByStudent = new Map<number, Array<{ rank: number; optionId: number }>>();
    for (const d of desires) {
      const list = wishesByStudent.get(d.studentId) ?? [];
      list.push({ rank: d.rank, optionId: d.optionId });
      wishesByStudent.set(d.studentId, list);
    }

    return rows.map((r) => ({
      id: r.id,
      nameAr: r.nameAr,
      classId: r.classId,
      classCode: r.classCode,
      levelCode: r.levelCode,
      sourceStreamCode: r.sourceStreamCode,
      birthDate: r.birthDate,
      repeatCount: r.repeatCount,
      marks: marksByStudent.get(r.id) ?? {},
      storedAverages: avgByStudent.get(r.id) ?? {},
      wishes: wishesByStudent.get(r.id) ?? [],
    }));
  }

  private async resolveRules(
    ruleRows: Awaited<ReturnType<RulesService['activeFor']>>,
  ): Promise<ResolvedRule[]> {
    if (ruleRows.length === 0) return [];
    const ids = [...new Set(ruleRows.map((r) => r.diagnosisId))];
    const entries = await Promise.all(
      ids.map(async (id) => [id, await this.diagnoses.snapshot(id)] as const),
    );
    const snapshots = new Map(entries);
    const resolved: ResolvedRule[] = [];
    for (const r of ruleRows) {
      const diag = snapshots.get(r.diagnosisId);
      if (!diag) continue;
      resolved.push({
        id: r.id,
        target: r.target as RuleTarget,
        combine: r.combine as 'AND' | 'OR',
        conditions: r.conditions,
        diagnosis: diag,
        proposeGroup: r.proposeGroup,
        levelCodes: r.levelCodes ?? [],
        streamCodes: r.streamCodes ?? [],
      });
    }
    return resolved;
  }
}
