import type { DiagnosisSnapshot } from '../schemas/casework';
import {
  type Condition,
  formatCondition,
  formatMetricValue,
  type MetricLabelOptions,
  metricNameAr,
  type RuleLogic,
  type ValueInBand,
} from './conditions';

/**
 * What the rule-based analyses (past schooling, term analysis) produce: a rule
 * matched on a target becomes a finding that carries its diagnosis and a "why" line.
 * Pure: no database.
 */

export type RuleTarget = 'STUDENT' | 'CLASS' | 'LEVEL' | 'STREAM' | 'SUBJECT' | 'PROFESSOR';

export interface ResolvedRule extends RuleLogic {
  id: number;
  target: RuleTarget;
  proposeGroup: boolean;
  /** Copy of the linked catalogue entry, carried by every finding. */
  diagnosis: DiagnosisSnapshot;
  /** Level codes the rule is limited to (D9); absent or empty = every level. */
  levelCodes?: string[];
  /** Stream codes the rule is limited to (secondary); absent or empty = every stream. */
  streamCodes?: string[];
}

export interface Finding {
  target: { kind: RuleTarget; id: number | string; labelAr: string };
  ruleId: number;
  diagnosis: DiagnosisSnapshot;
  values: ValueInBand[];
  whyAr: string;
}

/** Findings of one diagnosis; a student matched by several rules appears once. */
export interface DiagnosisGroup {
  diagnosis: DiagnosisSnapshot;
  students: Array<{ studentId: number; nameAr: string; whyAr: string[] }>;
  others: Finding[];
}

/** The students one STUDENT rule matched, proposed as a guidance group (one group per rule). */
export interface ProposedGroup {
  ruleId: number;
  nameAr: string;
  diagnosisId: number;
  studentIds: number[];
}

/** `الرياضيات 6.00 ✓ (الرياضيات < 8) و …`: each value against its band. */
export function whyLine(
  rule: RuleLogic,
  values: ValueInBand[],
  names: Record<string, string>,
  opts: MetricLabelOptions = {},
): string {
  return values
    .map((v, i) => {
      const c = rule.conditions[i] as Condition;
      const shown = v.value === null ? 'لا توجد علامة' : formatMetricValue(v.metric, v.value);
      const mark = v.inBand === null ? '؟' : v.inBand ? '✓' : '✗';
      return `${metricNameAr(v.metric, names, opts)} ${shown} ${mark} (${formatCondition(c, names, opts)})`;
    })
    .join(rule.combine === 'OR' ? ' أو ' : ' و ');
}

export function groupFindingsByDiagnosis(findings: Finding[]): DiagnosisGroup[] {
  const byDiagnosis = new Map<number, DiagnosisGroup>();
  for (const f of findings) {
    const entry = byDiagnosis.get(f.diagnosis.id) ?? { diagnosis: f.diagnosis, students: [], others: [] };
    if (f.target.kind === 'STUDENT') {
      const existing = entry.students.find((s) => s.studentId === f.target.id);
      if (existing) existing.whyAr.push(f.whyAr);
      else entry.students.push({ studentId: Number(f.target.id), nameAr: f.target.labelAr, whyAr: [f.whyAr] });
    } else {
      entry.others.push(f);
    }
    byDiagnosis.set(f.diagnosis.id, entry);
  }
  return [...byDiagnosis.values()];
}
