import { evaluateRule, type MetricValues } from '../conditions';
import { type Finding, type ProposedGroup, type ResolvedRule, whyLine } from '../findings';
import { parseRowKey } from './rows';
import type {
  OrganizationResult,
  OrganizationRowResult,
  OrganizationStudentLine,
  RowKey,
} from './types';

function pct(part: number, total: number): number | null {
  return total > 0 ? Number(((part / total) * 100).toFixed(2)) : null;
}

function mean(nums: Array<number | null>): number | null {
  const valid = nums.filter((n): n is number => n !== null && Number.isFinite(n));
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function levelAllowed(rule: ResolvedRule, levelCode: string): boolean {
  return !rule.levelCodes || rule.levelCodes.length === 0 || rule.levelCodes.includes(levelCode);
}

function streamAllowed(rule: ResolvedRule, streamCode: string | null): boolean {
  return (
    !rule.streamCodes ||
    rule.streamCodes.length === 0 ||
    (streamCode !== null && rule.streamCodes.includes(streamCode))
  );
}

export function evaluateOrganizationRules(p: {
  rules: ResolvedRule[];
  students: OrganizationStudentLine[];
  rows: OrganizationRowResult[];
  classes: OrganizationResult['classes'];
  subjectsByStudent: Record<number, Record<string, number | null>>;
  admissionByRow: Record<RowKey, number>;
  maxAgeByRow: Record<RowKey, number | null>;
  names: Record<string, string>;
}): { findings: Finding[]; proposedGroups: ProposedGroup[] } {
  const findings: Finding[] = [];
  const proposedGroups: ProposedGroup[] = [];

  // STUDENT rules
  const studentRules = p.rules.filter((r) => r.target === 'STUDENT');
  for (const rule of studentRules) {
    const matchedIds: number[] = [];
    for (const s of p.students) {
      const { levelCode, streamCode } = parseRowKey(s.rowKey);
      if (!levelAllowed(rule, levelCode) || !streamAllowed(rule, streamCode)) continue;

      const admission = p.admissionByRow[s.rowKey] ?? 10;
      const maxAge = p.maxAgeByRow[s.rowKey] ?? null;
      const values: MetricValues = {
        subjects: p.subjectsByStudent[s.studentId] ?? {},
        general: s.average,
        organization: {
          PROMOTION_GAP: s.average !== null ? Number((s.average - admission).toFixed(2)) : null,
          EXPECTED_REPEAT: s.status === 'REPEAT' ? 1 : 0,
          EXPECTED_LEAVE: s.status === 'LEAVE' ? 1 : 0,
          REPEAT_COUNT: s.repeatCount,
          AGE_MARGIN: maxAge !== null ? maxAge - s.age : null,
        },
      };

      const { match, values: evaluated } = evaluateRule(rule, values);
      if (match === true) {
        matchedIds.push(s.studentId);
        findings.push({
          target: { kind: 'STUDENT', id: s.studentId, labelAr: s.nameAr },
          ruleId: rule.id,
          diagnosis: rule.diagnosis,
          values: evaluated,
          whyAr: whyLine(rule, evaluated, p.names),
        });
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
  }

  // CLASS rules
  const classRules = p.rules.filter((r) => r.target === 'CLASS');
  for (const rule of classRules) {
    for (const cls of p.classes) {
      const { levelCode, streamCode } = parseRowKey(cls.rowKey);
      if (!levelAllowed(rule, levelCode) || !streamAllowed(rule, streamCode)) continue;

      const classStudents = p.students.filter((s) => s.classId === cls.classId);
      const reg = cls.counts.registered;
      const values: MetricValues = {
        subjects: {},
        general: mean(classStudents.map((s) => s.average)),
        organization: {
          PROMOTION_RATE: pct(cls.counts.pass, reg),
          REPEAT_RATE: pct(cls.counts.repeat, reg),
          LEAVE_RATE: pct(cls.counts.leave, reg),
          UNCLASSIFIED_RATE: pct(cls.counts.unknown, reg),
        },
      };
      const { match, values: evaluated } = evaluateRule(rule, values);
      if (match === true) {
        findings.push({
          target: { kind: 'CLASS', id: cls.classId, labelAr: cls.code },
          ruleId: rule.id,
          diagnosis: rule.diagnosis,
          values: evaluated,
          whyAr: whyLine(rule, evaluated, p.names),
        });
      }
    }
  }

  // LEVEL rules (aggregate rows per levelCode)
  const levelRules = p.rules.filter((r) => r.target === 'LEVEL');
  if (levelRules.length > 0) {
    const byLevel = new Map<string, OrganizationRowResult[]>();
    for (const r of p.rows) {
      const list = byLevel.get(r.row.levelCode) ?? [];
      list.push(r);
      byLevel.set(r.row.levelCode, list);
    }

    for (const rule of levelRules) {
      for (const [levelCode, levelRows] of byLevel.entries()) {
        if (!levelAllowed(rule, levelCode)) continue;
        const reg = levelRows.reduce((s, r) => s + r.counts.registered, 0);
        const pass = levelRows.reduce((s, r) => s + r.counts.pass, 0);
        const repeat = levelRows.reduce((s, r) => s + r.counts.repeat, 0);
        const leave = levelRows.reduce((s, r) => s + r.counts.leave, 0);
        const unknown = levelRows.reduce((s, r) => s + r.counts.unknown, 0);
        const headcount = levelRows.reduce((s, r) => s + r.counts.headcount, 0);
        const proposedNew = levelRows.reduce((s, r) => s + r.groups.proposedNew, 0);
        const seatless = levelRows.reduce((s, r) => s + r.groups.seatless, 0);
        const approved = levelRows.reduce((s, r) => s + r.groups.approvedGroups, 0);
        const keptNew = levelRows.reduce((s, r) => s + r.groups.keptNew, 0);
        const totalGroups = approved + keptNew;
        const levelStudents = p.students.filter((s) => parseRowKey(s.rowKey).levelCode === levelCode);

        const values: MetricValues = {
          subjects: {},
          general: mean(levelStudents.map((s) => s.average)),
          organization: {
            PROMOTION_RATE: pct(pass, reg),
            REPEAT_RATE: pct(repeat, reg),
            LEAVE_RATE: pct(leave, reg),
            UNCLASSIFIED_RATE: pct(unknown, reg),
            GROUP_SHORTFALL: proposedNew,
            SEATLESS_STUDENTS: seatless,
            AVERAGE_GROUP_SIZE: totalGroups > 0 ? Number((headcount / totalGroups).toFixed(2)) : null,
            HEADCOUNT_CHANGE: reg > 0 ? Number((((headcount - reg) / reg) * 100).toFixed(2)) : null,
          },
        };
        const { match, values: evaluated } = evaluateRule(rule, values);
        if (match === true) {
          findings.push({
            target: { kind: 'LEVEL', id: levelCode, labelAr: levelCode },
            ruleId: rule.id,
            diagnosis: rule.diagnosis,
            values: evaluated,
            whyAr: whyLine(rule, evaluated, p.names),
          });
        }
      }
    }
  }

  // STREAM rules (evaluated per organization row in secondary)
  const streamRules = p.rules.filter((r) => r.target === 'STREAM');
  for (const rule of streamRules) {
    for (const r of p.rows) {
      if (!r.row.streamCode) continue;
      if (!levelAllowed(rule, r.row.levelCode) || !streamAllowed(rule, r.row.streamCode)) continue;

      const reg = r.counts.registered;
      const rowStudents = p.students.filter((s) => s.rowKey === r.row.key);
      const values: MetricValues = {
        subjects: {},
        general: mean(rowStudents.map((s) => s.average)),
        organization: {
          PROMOTION_RATE: pct(r.counts.pass, reg),
          REPEAT_RATE: pct(r.counts.repeat, reg),
          LEAVE_RATE: pct(r.counts.leave, reg),
          UNCLASSIFIED_RATE: pct(r.counts.unknown, reg),
          GROUP_SHORTFALL: r.groups.proposedNew,
          SEATLESS_STUDENTS: r.groups.seatless,
          AVERAGE_GROUP_SIZE:
            r.groups.averageAfter !== null ? Number(r.groups.averageAfter.toFixed(2)) : null,
          HEADCOUNT_CHANGE:
            reg > 0 ? Number((((r.counts.headcount - reg) / reg) * 100).toFixed(2)) : null,
        },
      };
      const { match, values: evaluated } = evaluateRule(rule, values);
      if (match === true) {
        findings.push({
          target: { kind: 'STREAM', id: r.row.key, labelAr: r.row.labelAr },
          ruleId: rule.id,
          diagnosis: rule.diagnosis,
          values: evaluated,
          whyAr: whyLine(rule, evaluated, p.names),
        });
      }
    }
  }

  return { findings, proposedGroups };
}
