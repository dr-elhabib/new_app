import { formatClassCodeAr, formatLevelAr, formatStreamAr } from '../classes';
import { evaluateRule, type MetricValues } from '../conditions';
import { type Finding, type ProposedGroup, type ResolvedRule, whyLine } from '../findings';
import type { StudentOrientationRow } from './types';

const isNum = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

function mean(xs: number[]): number | null {
  if (xs.length === 0) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function studentMetricValues(
  row: StudentOrientationRow,
  marks: Readonly<Record<string, number | null>>,
): MetricValues {
  const wishProfiles: Record<number, number | null> = {};
  const wishProfileRanks: Record<number, number | null> = {};
  for (const w of row.wishEvaluations) {
    if (w.optionType === 'STREAM') {
      wishProfiles[w.rank] = w.profileAverage;
      wishProfileRanks[w.rank] = row.profileRanks[w.optionId] ?? null;
    } else {
      wishProfiles[w.rank] = null;
      wishProfileRanks[w.rank] = null;
    }
  }
  return {
    general: row.generalAverage,
    subjects: marks,
    wishProfiles,
    wishProfileRanks,
    grantedWish: row.status === 'CANDIDATE' ? row.grantedWishRank : null,
  };
}

function groupMetricValues(
  members: StudentOrientationRow[],
  marksByStudentId: ReadonlyMap<number, Readonly<Record<string, number | null>>>,
): MetricValues {
  const subjectCodes = new Set<string>();
  for (const m of members) {
    const marks = marksByStudentId.get(m.studentId);
    if (marks) for (const code of Object.keys(marks)) subjectCodes.add(code);
  }
  const subjects: Record<string, number | null> = {};
  for (const code of subjectCodes) {
    const vals = members
      .map((m) => marksByStudentId.get(m.studentId)?.[code])
      .filter(isNum);
    subjects[code] = mean(vals);
  }

  const wishSatisfiedRates: Record<number, number | null> = {};
  for (let rank = 1; rank <= 10; rank++) {
    let total = 0;
    let satisfied = 0;
    for (const m of members) {
      if (m.status !== 'CANDIDATE') continue;
      const w = m.wishEvaluations.find((e) => e.rank === rank);
      if (!w || w.optionType !== 'STREAM' || w.satisfied === null) continue;
      total += 1;
      if (w.satisfied) satisfied += 1;
    }
    if (total > 0) wishSatisfiedRates[rank] = (satisfied / total) * 100;
  }

  return {
    general: mean(members.map((m) => m.generalAverage).filter(isNum)),
    subjects,
    wishSatisfiedRates,
  };
}

function groupBy(
  rows: StudentOrientationRow[],
  key: (r: StudentOrientationRow) => string | null,
): Map<string, StudentOrientationRow[]> {
  const map = new Map<string, StudentOrientationRow[]>();
  for (const r of rows) {
    const k = key(r);
    if (k === null) continue;
    const list = map.get(k) ?? [];
    list.push(r);
    map.set(k, list);
  }
  return map;
}

export function evaluatePreOrientationRules(params: {
  rows: StudentOrientationRow[];
  marksByStudentId: ReadonlyMap<number, Readonly<Record<string, number | null>>>;
  subjectNamesAr: Record<string, string>;
  rules: ResolvedRule[];
}): { findings: Finding[]; proposedGroups: ProposedGroup[] } {
  const { rows, marksByStudentId, subjectNamesAr, rules } = params;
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

    switch (rule.target) {
      case 'STUDENT': {
        const matchedIds: number[] = [];
        for (const r of scoped) {
          const marks = marksByStudentId.get(r.studentId) ?? {};
          const matched = evaluateTarget(rule, studentMetricValues(r, marks), {
            kind: 'STUDENT',
            id: r.studentId,
            labelAr: r.nameAr,
          });
          if (matched) matchedIds.push(r.studentId);
        }
        if (rule.proposeGroup && matchedIds.length > 0) {
          proposedGroups.push({
            ruleId: rule.id,
            nameAr: rule.diagnosis.titleAr,
            diagnosisId: rule.diagnosis.id,
            studentIds: matchedIds,
          });
        }
        break;
      }
      case 'CLASS': {
        for (const [, members] of groupBy(scoped, (r) => String(r.classId))) {
          const first = members[0]!;
          evaluateTarget(rule, groupMetricValues(members, marksByStudentId), {
            kind: 'CLASS',
            id: first.classId,
            labelAr: formatClassCodeAr(first.classCode),
          });
        }
        break;
      }
      case 'LEVEL': {
        for (const [levelCode, members] of groupBy(scoped, (r) => r.levelCode)) {
          evaluateTarget(rule, groupMetricValues(members, marksByStudentId), {
            kind: 'LEVEL',
            id: levelCode,
            labelAr: formatLevelAr(levelCode),
          });
        }
        break;
      }
      case 'STREAM': {
        for (const [k, members] of groupBy(scoped, (r) =>
          r.sourceStreamCode ? `${r.levelCode}|${r.sourceStreamCode}` : null,
        )) {
          const first = members[0]!;
          evaluateTarget(rule, groupMetricValues(members, marksByStudentId), {
            kind: 'STREAM',
            id: k,
            labelAr: `${formatStreamAr(first.sourceStreamCode!)} (${formatLevelAr(first.levelCode)})`,
          });
        }
        break;
      }
      default:
        // ESTABLISHMENT, SUBJECT, PROFESSOR are not allowed for STREAM_FIT
        break;
    }
  }

  return { findings, proposedGroups };
}
