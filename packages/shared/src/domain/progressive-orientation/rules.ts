import { formatClassCodeAr, formatLevelAr, formatStreamAr } from '../classes';
import { evaluateRule, type MetricValues } from '../conditions';
import { type Finding, type ProposedGroup, type ResolvedRule, whyLine } from '../findings';
import type { ProgressiveStudentRow } from './types';

const isNum = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v);

function mean(xs: number[]): number | null {
  if (xs.length === 0) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function studentMetricValues(row: ProgressiveStudentRow): MetricValues {
  const placedWish =
    row.current.placedOptionId !== null
      ? row.current.wishes.find((w) => w.optionId === row.current.placedOptionId)
      : undefined;
  const grantedWish = placedWish ? placedWish.rank : 0;

  const wishProfiles: Record<number, number | null> = {};
  for (const w of row.current.wishes) {
    wishProfiles[w.rank] = w.optionType === 'STREAM' ? w.profileAverage : null;
  }

  return {
    general: row.current.generalAverage,
    subjects: row.current.subjectMarks ?? {},
    wishProfiles,
    grantedWish,
    proposalChanged: row.metrics.proposalChanged,
    wishProfileDeltas: row.metrics.wishProfileDeltas,
    wishCompatibility: row.metrics.wishCompatibility,
    statusDowngrade: row.metrics.statusDowngrade,
    waiting: row.metrics.waiting,
    untappedProfileGap: row.metrics.untappedProfileGap,
    persistentMissing: row.metrics.persistentMissing,
    wishChanges: row.metrics.wishChanges,
  };
}

function groupMetricValues(members: ProgressiveStudentRow[]): MetricValues {
  const subjectCodes = new Set<string>();
  for (const m of members) {
    const marks = m.current.subjectMarks;
    if (marks) for (const code of Object.keys(marks)) subjectCodes.add(code);
  }
  const subjects: Record<string, number | null> = {};
  for (const code of subjectCodes) {
    const vals = members.map((m) => m.current.subjectMarks?.[code]).filter(isNum);
    subjects[code] = mean(vals);
  }

  const wishSatisfiedRates: Record<number, number | null> = {};
  for (let rank = 1; rank <= 10; rank++) {
    let total = 0;
    let satisfied = 0;
    for (const m of members) {
      if (m.current.status !== 'CANDIDATE') continue;
      const w = m.current.wishes.find((e) => e.rank === rank);
      if (!w || w.optionType !== 'STREAM' || w.satisfied === null) continue;
      total += 1;
      if (w.satisfied) satisfied += 1;
    }
    if (total > 0) wishSatisfiedRates[rank] = (satisfied / total) * 100;
  }

  const compared = members.filter((m) => m.metrics.proposalChanged !== null);
  const proposalChangeRate =
    compared.length > 0
      ? (compared.filter((m) => m.metrics.proposalChanged === 1).length / compared.length) * 100
      : null;

  return {
    general: mean(members.map((m) => m.current.generalAverage).filter(isNum)),
    subjects,
    wishSatisfiedRates,
    proposalChangeRate,
  };
}

function groupBy(
  rows: ProgressiveStudentRow[],
  key: (r: ProgressiveStudentRow) => string | null,
): Map<string, ProgressiveStudentRow[]> {
  const map = new Map<string, ProgressiveStudentRow[]>();
  for (const r of rows) {
    const k = key(r);
    if (k === null) continue;
    const list = map.get(k) ?? [];
    list.push(r);
    map.set(k, list);
  }
  return map;
}

export function evaluateProgressiveRules(params: {
  rows: ProgressiveStudentRow[];
  subjectNamesAr: Record<string, string>;
  rules: ResolvedRule[];
}): { findings: Finding[]; proposedGroups: ProposedGroup[] } {
  const { rows, subjectNamesAr, rules } = params;
  const findings: Finding[] = [];
  const proposedGroups: ProposedGroup[] = [];

  const evaluateTarget = (
    rule: ResolvedRule,
    values: MetricValues,
    target: Finding['target'],
  ): boolean => {
    if (rule.conditions.length === 0) return false;
    const res = evaluateRule(rule, values);
    if (res.match !== true) return false;
    findings.push({
      target,
      ruleId: rule.id,
      diagnosis: rule.diagnosis,
      values: res.values,
      whyAr: whyLine(rule, res.values, subjectNamesAr),
    });
    return true;
  };

  for (const rule of rules) {
    const levels = rule.levelCodes ?? [];
    const streams = rule.streamCodes ?? [];
    const scoped = rows.filter(
      (r) =>
        (levels.length === 0 || levels.includes(r.levelCode)) &&
        (streams.length === 0 || (r.sourceStreamCode !== null && streams.includes(r.sourceStreamCode))),
    );

    if (rule.target === 'STUDENT') {
      const matchedIds: number[] = [];
      for (const r of scoped) {
        if (
          evaluateTarget(rule, studentMetricValues(r), {
            kind: 'STUDENT',
            id: r.studentId,
            labelAr: r.nameAr,
          })
        ) {
          matchedIds.push(r.studentId);
        }
      }
      if (rule.proposeGroup && matchedIds.length > 0) {
        proposedGroups.push({
          ruleId: rule.id,
          nameAr: rule.diagnosis.titleAr,
          diagnosisId: rule.diagnosis.id,
          studentIds: matchedIds,
        });
      }
      continue;
    }

    if (rule.target === 'CLASS') {
      const byClass = groupBy(scoped, (r) => `${r.classId}|${r.classCode}`);
      for (const [, members] of byClass) {
        const first = members[0]!;
        evaluateTarget(rule, groupMetricValues(members), {
          kind: 'CLASS',
          id: first.classId,
          labelAr: formatClassCodeAr(first.classCode),
        });
      }
      continue;
    }

    if (rule.target === 'LEVEL') {
      const byLevel = groupBy(scoped, (r) => r.levelCode);
      for (const [levelCode, members] of byLevel) {
        evaluateTarget(rule, groupMetricValues(members), {
          kind: 'LEVEL',
          id: levelCode,
          labelAr: formatLevelAr(levelCode),
        });
      }
      continue;
    }

    if (rule.target === 'STREAM') {
      const byStream = groupBy(scoped, (r) =>
        r.sourceStreamCode ? `${r.levelCode}|${r.sourceStreamCode}` : null,
      );
      for (const [k, members] of byStream) {
        const first = members[0]!;
        evaluateTarget(rule, groupMetricValues(members), {
          kind: 'STREAM',
          id: k,
          labelAr: `${formatStreamAr(first.sourceStreamCode!)} (${formatLevelAr(first.levelCode)})`,
        });
      }
    }
  }

  return { findings, proposedGroups };
}
