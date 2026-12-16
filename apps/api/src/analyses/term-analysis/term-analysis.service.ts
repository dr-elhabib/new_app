import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  AppError,
  buildTermAnalysisReport,
  buildTermSnapshotDiff,
  buildTermYearOverYear,
  calculateTermAnalysis,
  completeness,
  ErrorCode,
  formatRule,
  readinessBlocks,
  type ResolvedRule,
  type RuleTarget,
  ruleLabelOptions,
  type SchoolTerm,
  type TermAnalysisCounts,
  type TermAnalysisInput,
  type TermAnalysisReportView,
  type TermAnalysisResponse,
  type TermAnalysisResult,
  termAnalysisReadiness,
  type TermKey,
  type TermSnapshotSummary,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { DiagnosesService } from '../../casework/diagnoses.service';
import { GroupsService } from '../../casework/groups.service';
import { type RuleRow } from '../rules.repository';
import { RulesService } from '../rules.service';
import { TermAnalysisRepository } from './term-analysis.repository';

const ANALYSIS = AnalysisCode.TERM_ANALYSIS;
const SCHOOL_TERMS: SchoolTerm[] = ['T1', 'T2', 'T3'];
const PREVIOUS_TERM: Partial<Record<TermKey, SchoolTerm>> = { T2: 'T1', T3: 'T2' };
const isSchoolTerm = (t: string): t is SchoolTerm => (SCHOOL_TERMS as string[]).includes(t);

type Marks = Awaited<ReturnType<TermAnalysisRepository['listMarks']>>;

export interface TermAnalysisComputed {
  response: TermAnalysisResponse;
  /** The rules as they were applied, kept with a saved result for its actions. */
  resolved: ResolvedRule[];
}

/** The live term analysis: loads one adviser-year, calculates on request (decision 0.14). */
@Injectable()
export class TermAnalysisService {
  constructor(
    private readonly repo: TermAnalysisRepository,
    private readonly rules: RulesService,
    private readonly diagnoses: DiagnosesService,
    private readonly groups: GroupsService,
  ) {}

  async compute(scope: OwnerScope, term: TermKey, shouldRun = true): Promise<TermAnalysisComputed> {
    const exec = this.repo.executor;
    const schoolType = await this.repo.findAdviserSchoolType(exec, scope.adviserId);
    const [ruleRows, names] = await Promise.all([
      this.rules.activeFor(ANALYSIS, schoolType),
      this.rules.subjectNamesAr(),
    ]);
    const rules = ruleRows.map((r) => ({
      id: r.id,
      target: r.target as RuleTarget,
      textAr: formatRule(r, names, ruleLabelOptions(ANALYSIS)),
      diagnosisId: r.diagnosisId,
      proposeGroup: r.proposeGroup,
    }));
    const [snapshot, prevSnapshot, historyRows] = await Promise.all([
      this.repo.loadSnapshot(exec, scope, term),
      this.repo.findPreviousYearSnapshot(exec, scope, term),
      this.repo.listSnapshotHistory(exec, scope, term),
    ]);
    const history: TermSnapshotSummary[] = historyRows.map((h) => ({
      id: h.id,
      savedAt: h.savedAt.toISOString(),
      average: h.payload.result.establishment.average,
      passRate: h.payload.result.establishment.passRate,
      headcount: h.payload.result.establishment.headcount,
      findingsCount: h.payload.result.findings.length,
    }));
    const diffWithPrevious =
      historyRows.length >= 2
        ? buildTermSnapshotDiff(
            historyRows[0]!.payload.result,
            historyRows[1]!.payload.result,
            historyRows[1]!.savedAt.toISOString(),
          )
        : null;
    const yoyFor = (res: TermAnalysisResult | null) =>
      res && prevSnapshot
        ? buildTermYearOverYear(res, prevSnapshot.payload.result, prevSnapshot.yearLabel, prevSnapshot.savedAt.toISOString())
        : null;

    if (scope.readOnly) {
      // Past years are history only: the saved copy, never a recalculation (spec §4.7).
      const pastResult = snapshot?.payload.result ?? null;
      const pastPairs = pastResult
        ? pastResult.findings
            .filter((f) => f.target.kind === 'STUDENT')
            .map((f) => ({ studentId: Number(f.target.id), diagnosisId: f.diagnosis.id }))
        : [];
      const handledLinks = await this.repo.findHandledActionLinks(exec, scope, pastPairs);
      return {
        response: {
          term,
          readiness: [{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }],
          result: pastResult,
          saved: snapshot ? { savedAt: snapshot.savedAt.toISOString(), stale: false } : null,
          rules,
          yearOverYear: yoyFor(pastResult),
          history,
          diffWithPrevious,
          handledLinks,
        },
        resolved: snapshot?.payload.resolved ?? [],
      };
    }

    const { input, marks } = await this.loadInput(scope, term, names);
    const resolved = await this.resolveRules(ruleRows);
    const result = calculateTermAnalysis(input, resolved);
    const termLocked = term === 'ANNUAL' ? true : await this.repo.isTermLocked(exec, scope, term);
    const readiness = termAnalysisReadiness(this.counts(input, marks, result, term, termLocked, ruleRows.length, names));
    const saved = snapshot ? { savedAt: snapshot.savedAt.toISOString(), stale: await this.isStale(scope, term, snapshot.gradesVersion) } : null;
    const finalResult = shouldRun
      ? readinessBlocks(readiness)
        ? null
        : result
      : (snapshot?.payload.result ?? null);
    const pairs = finalResult
      ? finalResult.findings
          .filter((f) => f.target.kind === 'STUDENT')
          .map((f) => ({ studentId: Number(f.target.id), diagnosisId: f.diagnosis.id }))
      : [];
    const [handledLinks, createdGroups] = await Promise.all([
      this.repo.findHandledActionLinks(exec, scope, pairs),
      this.groups.findCreatedBySourceRef(scope, `${ANALYSIS}:${scope.yearId}:${term}`),
    ]);
    return {
      response: {
        term,
        readiness,
        result: finalResult,
        saved,
        rules,
        yearOverYear: yoyFor(finalResult),
        history,
        diffWithPrevious,
        handledLinks,
        createdGroups,
      },
      resolved,
    };
  }

  /** Official Typst report data, always built from the term's saved copy (spec §4.7). */
  async getReport(scope: OwnerScope, term: TermKey): Promise<TermAnalysisReportView> {
    const exec = this.repo.executor;
    const [snapshot, prevSnapshot] = await Promise.all([
      this.repo.loadSnapshot(exec, scope, term),
      this.repo.findPreviousYearSnapshot(exec, scope, term),
    ]);
    if (!snapshot) throw new AppError(ErrorCode.NOT_FOUND);
    const result = snapshot.payload.result;
    const yearOverYear = prevSnapshot
      ? buildTermYearOverYear(result, prevSnapshot.payload.result, prevSnapshot.yearLabel, prevSnapshot.savedAt.toISOString())
      : null;
    const savedAt = snapshot.savedAt.toISOString();
    return buildTermAnalysisReport({ term, computedAt: savedAt, savedAt, result, yearOverYear });
  }

  /** A saved copy is stale once the term's grades or official averages changed after it was made. */
  private async isStale(scope: OwnerScope, term: TermKey, savedVersion: Date | null): Promise<boolean> {
    const now = await this.repo.gradesVersion(this.repo.executor, scope, term);
    if (now === null) return false;
    return savedVersion === null || now.getTime() > savedVersion.getTime();
  }

  private async loadInput(scope: OwnerScope, term: TermKey, names: Record<string, string>) {
    const exec = this.repo.executor;
    const [classes, curriculum, students, professorClasses] = await Promise.all([
      this.repo.listClasses(exec, scope),
      this.repo.curriculumByLevelAndStream(exec),
      this.repo.listActiveStudents(exec, scope),
      this.repo.listProfessorClasses(exec, scope),
    ]);
    const ids = students.map((s) => s.id);
    const [marks, averages] = await Promise.all([
      this.repo.listMarks(exec, scope, ids),
      this.repo.listTermAverages(exec, scope, ids),
    ]);

    const marksBy = new Map<number, TermAnalysisInput['students'][number]['marks']>();
    for (const m of marks) {
      if (!isSchoolTerm(m.term)) continue;
      const byTerm = marksBy.get(m.studentId) ?? {};
      (byTerm[m.term] ??= {})[m.subjectCode] = m.isAbsent || m.mark === null ? null : Number(m.mark);
      marksBy.set(m.studentId, byTerm);
    }
    const averagesBy = new Map<number, TermAnalysisInput['students'][number]['storedAverages']>();
    for (const a of averages) {
      if (!isSchoolTerm(a.term)) continue;
      const byTerm = averagesBy.get(a.studentId) ?? {};
      byTerm[a.term] = { value: a.value, source: a.source };
      averagesBy.set(a.studentId, byTerm);
    }

    const input: TermAnalysisInput = {
      term,
      subjectNamesAr: names,
      classes: classes.map((c) => ({ id: c.id, code: c.code, levelCode: c.levelCode, streamCode: c.streamCode })),
      curriculum,
      students: students.map((s) => ({
        id: s.id,
        nameAr: s.nameAr,
        classId: s.classId,
        sex: s.sex,
        repeating: s.repeating,
        marks: marksBy.get(s.id) ?? {},
        storedAverages: averagesBy.get(s.id) ?? {},
      })),
      professorClasses,
    };
    return { input, marks };
  }

  /** Every rule with a copy of its diagnosis; a rule whose diagnosis was archived is left out. */
  private async resolveRules(rows: RuleRow[]): Promise<ResolvedRule[]> {
    const snapshots = await this.diagnoses.snapshotsByIds(rows.map((r) => r.diagnosisId));
    return rows.flatMap((r) => {
      const diagnosis = snapshots.get(r.diagnosisId);
      if (!diagnosis) return [];
      return [
        {
          id: r.id,
          target: r.target as RuleTarget,
          combine: r.combine,
          conditions: r.conditions,
          proposeGroup: r.proposeGroup,
          diagnosis,
          levelCodes: r.levelCodes,
          streamCodes: r.streamCodes ?? [],
        },
      ];
    });
  }

  private counts(
    input: TermAnalysisInput,
    marks: Marks,
    result: TermAnalysisResult,
    term: TermKey,
    termLocked: boolean,
    rules: number,
    names: Record<string, string>,
  ): TermAnalysisCounts {
    const hasData = (s: TermAnalysisInput['students'][number], t: SchoolTerm) =>
      Object.keys(s.marks[t] ?? {}).length > 0 || s.storedAverages[t] !== undefined;
    const withData = (t: SchoolTerm) => input.students.filter((s) => hasData(s, t)).length;
    const previous = PREVIOUS_TERM[term];
    return {
      term,
      enrolled: input.students.length,
      studentsWithTermData: isSchoolTerm(term) ? withData(term) : input.students.length,
      incompleteClasses: isSchoolTerm(term) ? this.incompleteClasses(input, marks, term, names) : [],
      studentsWithoutAverage: result.excluded.noAverage.length + result.excluded.incompleteAverage.length,
      termLocked,
      rules,
      studentsWithPreviousTermData: previous ? withData(previous) : 0,
      termsWithoutData: SCHOOL_TERMS.filter((t) => withData(t) === 0),
      mismatches: result.mismatches.length,
    };
  }

  /** Classes where a curriculum subject has fewer marks (or absences) than active students. */
  private incompleteClasses(input: TermAnalysisInput, marks: Marks, term: SchoolTerm, names: Record<string, string>) {
    const classOf = new Map(input.students.map((s) => [s.id, s.classId]));
    const present = new Map<string, number>();
    for (const m of marks) {
      const classId = classOf.get(m.studentId);
      if (m.term !== term || classId === undefined || (m.mark === null && !m.isAbsent)) continue;
      const key = `${classId}:${m.subjectCode}`;
      present.set(key, (present.get(key) ?? 0) + 1);
    }
    const expected = input.classes.map((c) => ({
      classId: c.id,
      subjects: (input.curriculum[`${c.levelCode}|${c.streamCode ?? ''}`] ?? []).map((s) => s.code),
      students: input.students.filter((s) => s.classId === c.id).length,
    }));
    const presentRows = [...present].map(([key, count]) => {
      const [classId, subjectCode] = key.split(':') as [string, string];
      return { classId: Number(classId), subjectCode, count };
    });
    const codeOf = new Map(input.classes.map((c) => [c.id, c.code]));
    return completeness(expected, presentRows)
      .filter((c) => c.missingSubjects.length > 0)
      .map((c) => ({
        classCode: codeOf.get(c.classId) ?? String(c.classId),
        missingSubjectsAr: c.missingSubjects.map((code) => names[code] ?? code),
      }));
  }
}
