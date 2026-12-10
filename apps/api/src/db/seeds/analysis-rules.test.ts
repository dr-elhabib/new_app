import { describe, expect, it } from 'vitest';
import { analysisRuleInputSchema } from '@oriachad/shared';
import { DEFAULT_RULES } from './analysis-rules';

describe('seed DEFAULT_RULES for EDUCATIONAL_ORGANIZATION', () => {
  it('there are 11 rule rows (8 rule definitions with LEVEL+STREAM duplicates) and right proposeGroup flags', () => {
    const orgRules = DEFAULT_RULES.filter((r) => r.analysis === 'EDUCATIONAL_ORGANIZATION');
    // Spec §6.7: 4 STUDENT + 1 CLASS + 3 (LEVEL + STREAM) = 11 rows (rules 6, 7, 8 are LEVEL and STREAM)
    expect(orgRules.length).toBe(11);
    const proposeFlags = orgRules.filter((r) => r.proposeGroup).map((r) => r.diagnosis);
    expect(proposeFlags).toEqual(['orgPromotionThreshold', 'orgLeaveRisk', 'orgLastRepeat']);
  });

  it('every EDUCATIONAL_ORGANIZATION default rule passes analysisRuleInputSchema', () => {
    const orgRules = DEFAULT_RULES.filter((r) => r.analysis === 'EDUCATIONAL_ORGANIZATION');
    for (const r of orgRules) {
      const parsed = analysisRuleInputSchema.safeParse({
        analysis: r.analysis,
        schoolType: 'MIDDLE',
        target: r.target,
        combine: r.combine,
        conditions: r.conditions,
        diagnosisId: 1,
        proposeGroup: r.proposeGroup,
      });
      expect(parsed.success, `failed for ${r.diagnosis} (${r.target})`).toBe(true);
    }
  });
});
