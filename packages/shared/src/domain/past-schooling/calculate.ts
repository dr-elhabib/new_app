import { evaluateRule, type Metric, type MetricValues, type RuleLogic } from '../conditions';
import {
  type DiagnosisGroup,
  type Finding,
  groupFindingsByDiagnosis,
  type ProposedGroup,
  type ResolvedRule,
  whyLine,
} from '../findings';

// Kept importable from here for the past-schooling modules (report.ts) that predate domain/findings.
export type { Finding, ResolvedRule, RuleTarget } from '../findings';

/**
 * Past schooling (الماضي الدراسي, 2.26): last year's annual marks of this year's
 * students, checked against the admin's band rules. Every rule leads to a
 * diagnosis of the catalogue. Pure: no database, no adviser or year id, no "today".
 */

export interface PastSchoolingInput {
  subjectNamesAr: Record<string, string>;
  /** This year's classes: results are grouped by the classes the adviser works with now. */
  classes: { id: number; code: string; level: string; stream: string | null }[];
  /** This year's students with last year's annual marks (absent subject = no mark). */
  students: { id: number; nameAr: string; classId: number; marks: Record<string, number | null> }[];
  /** Last year: who taught which subject to which of these students. */
  professorClasses: { professorId: number; nameAr: string; subjectCode: string; studentIds: number[] }[];
}

export interface PastSchoolingResult {
  findings: Finding[];
  /** Findings grouped by diagnosis; a student matched by several rules appears once. */
  byDiagnosis: DiagnosisGroup[];
  proposedGroups: ProposedGroup[];
  /** Students with no mark at all last year: listed apart, never counted as 0. */
  noData: { studentIds: number[] };
}

const mean = (xs: number[]): number | null =>
  xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length;

type Student = PastSchoolingInput['students'][number];

function presentMarks(s: Student): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(s.marks)) if (v !== null && v !== undefined) out[k] = v;
  return out;
}

function studentValues(s: Student): MetricValues {
  const marks = presentMarks(s);
  return { subjects: marks, general: mean(Object.values(marks)) };
}

const passRate = (vals: number[]) =>
  vals.length > 0 ? Math.round((vals.filter((x) => x >= 10).length / vals.length) * 1000) / 10 : null;

const subjectOf = (m: Metric): string | null =>
  m.kind === 'SUBJECT_AVERAGE' || m.kind === 'PASS_RATE' ? (m.subject ?? null) : null;

/** Group values: each subject's mean & pass rate over the students who have it; general = mean & pass rate of their general averages. */
function groupValues(students: Student[]): MetricValues {
  const bySubject = new Map<string, number[]>();
  const generals: number[] = [];
  for (const s of students) {
    const marks = presentMarks(s);
    for (const [k, v] of Object.entries(marks)) bySubject.set(k, [...(bySubject.get(k) ?? []), v]);
    const g = mean(Object.values(marks));
    if (g !== null) generals.push(g);
  }
  return {
    subjects: Object.fromEntries([...bySubject].map(([k, v]) => [k, mean(v)])),
    general: mean(generals),
    passRate: {
      general: passRate(generals),
      subjects: Object.fromEntries([...bySubject].map(([k, v]) => [k, passRate(v)])),
    },
  };
}

export function calculatePastSchooling(
  input: PastSchoolingInput,
  rules: ResolvedRule[],
): PastSchoolingResult {
  const names = input.subjectNamesAr;
  const withData = input.students.filter((s) => Object.keys(presentMarks(s)).length > 0);
  const noData = input.students.filter((s) => Object.keys(presentMarks(s)).length === 0).map((s) => s.id);
  const classById = new Map(input.classes.map((c) => [c.id, c]));
  const findings: Finding[] = [];
  const proposedGroups: PastSchoolingResult['proposedGroups'] = [];

  const evaluate = (
    rule: ResolvedRule,
    logic: RuleLogic,
    values: MetricValues,
    target: Finding['target'],
  ): boolean => {
    const r = evaluateRule(logic, values);
    if (r.match !== true) return false;
    findings.push({ target, ruleId: rule.id, diagnosis: rule.diagnosis, values: r.values, whyAr: whyLine(logic, r.values, names) });
    return true;
  };

  /** Students grouped by a key of their (this year's) class. */
  const groupBy = (key: (c: PastSchoolingInput['classes'][number]) => string | null) => {
    const groups = new Map<string, Student[]>();
    for (const s of withData) {
      const c = classById.get(s.classId);
      const k = c ? key(c) : null;
      if (k !== null) groups.set(k, [...(groups.get(k) ?? []), s]);
    }
    return groups;
  };

  for (const rule of rules) {
    switch (rule.target) {
      case 'STUDENT': {
        const matched: number[] = [];
        for (const s of withData) {
          if (evaluate(rule, rule, studentValues(s), { kind: 'STUDENT', id: s.id, labelAr: s.nameAr })) {
            matched.push(s.id);
          }
        }
        if (rule.proposeGroup && matched.length > 0) {
          proposedGroups.push({
            ruleId: rule.id,
            nameAr: rule.diagnosis.titleAr,
            diagnosisId: rule.diagnosis.id,
            studentIds: matched,
          });
        }
        break;
      }
      case 'CLASS':
        for (const c of input.classes) {
          const members = withData.filter((s) => s.classId === c.id);
          if (members.length) evaluate(rule, rule, groupValues(members), { kind: 'CLASS', id: c.id, labelAr: c.code });
        }
        break;
      case 'LEVEL':
        for (const [level, members] of groupBy((c) => c.level)) {
          evaluate(rule, rule, groupValues(members), { kind: 'LEVEL', id: level, labelAr: level });
        }
        break;
      case 'STREAM':
        for (const [stream, members] of groupBy((c) => c.stream)) {
          evaluate(rule, rule, groupValues(members), { kind: 'STREAM', id: stream, labelAr: stream });
        }
        break;
      case 'SUBJECT': {
        // Each subject named in the rule is judged on its own school-wide mean and pass rate.
        const school = groupValues(withData);
        const subjects = [
          ...new Set(
            rule.conditions.flatMap((c) => {
              const s = subjectOf(c.metric);
              return s ? [s] : [];
            }),
          ),
        ];
        for (const subject of subjects) {
          const logic: RuleLogic = {
            combine: rule.combine,
            conditions: rule.conditions.filter((c) => subjectOf(c.metric) === subject),
          };
          evaluate(rule, logic, school, { kind: 'SUBJECT', id: subject, labelAr: names[subject] ?? subject });
        }
        break;
      }
      case 'PROFESSOR':
        // Only the professor's own classes and the conditions on their own subject (bug 2).
        for (const p of input.professorClasses) {
          const logic: RuleLogic = {
            combine: rule.combine,
            conditions: rule.conditions.filter((c) => subjectOf(c.metric) === p.subjectCode),
          };
          if (logic.conditions.length === 0) continue;
          const own = new Set(p.studentIds);
          const members = withData.filter((s) => own.has(s.id));
          if (members.length) {
            evaluate(rule, logic, groupValues(members), { kind: 'PROFESSOR', id: p.professorId, labelAr: p.nameAr });
          }
        }
        break;
    }
  }

  return {
    findings,
    byDiagnosis: groupFindingsByDiagnosis(findings),
    proposedGroups,
    noData: { studentIds: noData },
  };
}
