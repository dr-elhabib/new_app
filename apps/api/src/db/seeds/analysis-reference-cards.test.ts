import { describe, expect, it } from 'vitest';
import { AnalysisCode, checkStepDependencies, createCardSchema } from '@oriachad/shared';
import { ANALYSIS_REFERENCE_CARDS } from './analysis-reference-cards';

describe('ANALYSIS_REFERENCE_CARDS seed data', () => {
  it('validates every seeded card and its steps against createCardSchema and checkStepDependencies', () => {
    const codes = new Set<string>();
    for (const card of ANALYSIS_REFERENCE_CARDS) {
      expect(codes.has(card.code)).toBe(false);
      codes.add(card.code);

      const parsed = createCardSchema.safeParse({
        code: card.code,
        titleAr: card.titleAr,
        category: card.category,
        audience: card.audience,
        timeType: card.timeType,
        isPermanent: card.isPermanent,
        materielToots: card.materielToots,
        feedback: card.feedback,
        runMonth: card.runMonth,
        runWeek: card.runWeek,
        steps: card.steps,
      });
      expect(parsed.success, `Card ${card.code} failed schema validation`).toBe(true);

      const deps = checkStepDependencies(card.steps);
      expect(deps.ok, `Card ${card.code} has invalid step dependencies`).toBe(true);
    }
  });

  it('covers all non-PAST_SCHOOLING analyses and their terms', () => {
    const targets = ANALYSIS_REFERENCE_CARDS.flatMap((c) =>
      c.steps.filter((s) => s.kind === 'OPEN_ANALYSIS').map((s) => s.target),
    );

    expect(targets).toContain(`${AnalysisCode.TERM_ANALYSIS}?term=T1`);
    expect(targets).toContain(`${AnalysisCode.TERM_ANALYSIS}?term=T2`);
    expect(targets).toContain(`${AnalysisCode.TERM_ANALYSIS}?term=T3`);
    expect(targets).toContain(`${AnalysisCode.STREAM_FIT}?term=T1`);
    expect(targets).toContain(`${AnalysisCode.STREAM_FIT}?term=T2`);
    expect(targets).toContain(`${AnalysisCode.PROGRESSIVE_ORIENTATION}?term=T1`);
    expect(targets).toContain(`${AnalysisCode.PROGRESSIVE_ORIENTATION}?term=T2`);
    expect(targets).toContain(AnalysisCode.GUIDANCE_PATHWAY);
    expect(targets).toContain(AnalysisCode.EDUCATIONAL_ORGANIZATION);
    expect(targets).toContain(`${AnalysisCode.CLASS_COUNCIL}?term=T1`);
    expect(targets).toContain(`${AnalysisCode.CLASS_COUNCIL}?term=T2`);
    expect(targets).toContain(`${AnalysisCode.CLASS_COUNCIL}?term=T3`);

    const p1 = ANALYSIS_REFERENCE_CARDS.find((c) => c.code === 'PROGRESSIVE-T1');
    const p2 = ANALYSIS_REFERENCE_CARDS.find((c) => c.code === 'PROGRESSIVE-T2');
    expect(p1).toBeDefined();
    expect(p2).toBeDefined();
    expect(p1!.steps.filter((s) => s.kind === 'OPEN_ANALYSIS')).toHaveLength(1);
    expect(p2!.steps.filter((s) => s.kind === 'OPEN_ANALYSIS')).toHaveLength(1);
  });
});
