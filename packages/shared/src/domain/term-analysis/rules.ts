import { formatClassCodeAr, formatLevelAr, formatStreamAr } from '../classes';
import { evaluateRule, type Metric, type MetricValues, type RuleLogic } from '../conditions';
import { type Finding, type ProposedGroup, type ResolvedRule, whyLine } from '../findings';
import type { StudentValues } from './calculate';
import { mean } from './stats';
import type { TermAnalysisInput } from './types';

/**
 * Diagnosis rules of the term analysis (D7–D9): one rule set for every term,
 * evaluated on the analysed term's values. «معدل الفصل» is the student's term
 * average; progress is the change since the previous term; pass rate exists for
 * groups only. A value that cannot be known makes its condition unknown.
 */

export interface TermRuleContext {
  values: StudentValues[];
  /** False in T1 and the annual view: progress is unknown there. */
  hasPrevious: boolean;
  professorClasses: TermAnalysisInput['professorClasses'];
  names: Record<string, string>;
}

const GENERAL_AR = 'معدل الفصل';
const isNum = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
const delta = (cur: number | null | undefined, prev: number | null | undefined) =>
  isNum(cur) && isNum(prev) ? cur - prev : null;
const rate = (xs: number[]) => (xs.length ? (xs.filter((x) => x >= 10).length / xs.length) * 100 : null);

function subjectOf(metric: Metric): string | undefined {
  return metric.kind === 'SUBJECT_AVERAGE' || metric.kind === 'PROGRESS' || metric.kind === 'PASS_RATE'
    ? metric.subject
    : undefined;
}

function studentMetrics(v: StudentValues, hasPrevious: boolean): MetricValues {
  const progress = hasPrevious
    ? {
        general: delta(v.value, v.previous),
        subjects: Object.fromEntries(Object.keys(v.marks).map((c) => [c, delta(v.marks[c], v.previousMarks[c])])),
      }
    : undefined;
  return { general: v.value, subjects: v.marks, progress };
}

function groupMetrics(members: StudentValues[], hasPrevious: boolean): MetricValues {
  const codes = [...new Set(members.flatMap((m) => Object.keys(m.marks)))];
  const marksOf = (code: string) => members.map((m) => m.marks[code]).filter(isNum);
  const deltasOf = (code: string) => members.map((m) => delta(m.marks[code], m.previousMarks[code])).filter(isNum);
  const averages = members.map((m) => m.value).filter(isNum);
  return {
    general: mean(averages),
    subjects: Object.fromEntries(codes.map((c) => [c, mean(marksOf(c))])),
    progress: hasPrevious
      ? {
          general: mean(members.map((m) => delta(m.value, m.previous)).filter(isNum)),
          subjects: Object.fromEntries(codes.map((c) => [c, mean(deltasOf(c))])),
        }
      : undefined,
    passRate: {
      general: rate(averages),
      subjects: Object.fromEntries(codes.map((c) => [c, rate(marksOf(c))])),
    },
  };
}

function groupBy(values: StudentValues[], key: (v: StudentValues) => string | null) {
  const out = new Map<string, StudentValues[]>();
  for (const v of values) {
    const k = key(v);
    if (k !== null) out.set(k, [...(out.get(k) ?? []), v]);
  }
  return out;
}

/** The rule restricted to the conditions about one subject (subject and professor targets). */
function onSubject(rule: RuleLogic, subject: string): RuleLogic {
  return { combine: rule.combine, conditions: rule.conditions.filter((c) => subjectOf(c.metric) === subject) };
}

export function evaluateTermRules(
  ctx: TermRuleContext,
  rules: ResolvedRule[],
): { findings: Finding[]; proposedGroups: ProposedGroup[] } {
  const findings: Finding[] = [];
  const proposedGroups: ProposedGroup[] = [];

  const evaluate = (rule: ResolvedRule, logic: RuleLogic, values: MetricValues, target: Finding['target']) => {
    if (logic.conditions.length === 0) return false;
    const r = evaluateRule(logic, values);
    if (r.match !== true) return false;
    const whyAr = whyLine(logic, r.values, ctx.names, { generalAr: GENERAL_AR });
    findings.push({ target, ruleId: rule.id, diagnosis: rule.diagnosis, values: r.values, whyAr });
    return true;
  };

  for (const rule of rules) {
    const levels = rule.levelCodes ?? [];
    const streams = rule.streamCodes ?? [];
    const scoped = ctx.values.filter(
      (v) =>
        (levels.length === 0 || levels.includes(v.cls.levelCode)) &&
        (streams.length === 0 || (v.cls.streamCode !== null && streams.includes(v.cls.streamCode))),
    );
    const onGroups = (key: (v: StudentValues) => string | null, label: (members: StudentValues[], k: string) => string, id: (members: StudentValues[], k: string) => number | string) => {
      for (const [k, members] of groupBy(scoped, key)) {
        evaluate(rule, rule, groupMetrics(members, ctx.hasPrevious), { kind: rule.target, id: id(members, k), labelAr: label(members, k) });
      }
    };

    switch (rule.target) {
      case 'STUDENT': {
        const matched = scoped
          .filter((v) =>
            evaluate(rule, rule, studentMetrics(v, ctx.hasPrevious), {
              kind: 'STUDENT',
              id: v.student.id,
              labelAr: v.student.nameAr,
            }),
          )
          .map((v) => v.student.id);
        if (rule.proposeGroup && matched.length) {
          proposedGroups.push({ ruleId: rule.id, nameAr: rule.diagnosis.titleAr, diagnosisId: rule.diagnosis.id, studentIds: matched });
        }
        break;
      }
      case 'CLASS':
        onGroups((v) => String(v.cls.id), (m) => formatClassCodeAr(m[0]!.cls.code), (m) => m[0]!.cls.id);
        break;
      case 'LEVEL':
        onGroups((v) => v.cls.levelCode, (_m, k) => formatLevelAr(k), (_m, k) => k);
        break;
      case 'STREAM':
        onGroups(
          (v) => (v.cls.streamCode ? `${v.cls.levelCode}|${v.cls.streamCode}` : null),
          (m) => `${formatStreamAr(m[0]!.cls.streamCode!)} (${formatLevelAr(m[0]!.cls.levelCode)})`,
          (_m, k) => k,
        );
        break;
      case 'SUBJECT': {
        const school = groupMetrics(scoped, ctx.hasPrevious);
        const subjects = [...new Set(rule.conditions.map((c) => subjectOf(c.metric)).filter((s): s is string => !!s))];
        for (const subject of subjects) {
          evaluate(rule, onSubject(rule, subject), school, {
            kind: 'SUBJECT',
            id: subject,
            labelAr: ctx.names[subject] ?? subject,
          });
        }
        break;
      }
      case 'PROFESSOR':
        for (const p of ctx.professorClasses) {
          const own = new Set(p.classIds);
          const members = scoped.filter((v) => own.has(v.cls.id));
          if (members.length === 0) continue;
          evaluate(rule, onSubject(rule, p.subjectCode), groupMetrics(members, ctx.hasPrevious), {
            kind: 'PROFESSOR',
            id: p.professorId,
            labelAr: p.nameAr,
          });
        }
        break;
    }
  }
  return { findings, proposedGroups };
}
