import { describe, expect, it } from 'vitest';
import {
  cardStepKindSchema,
  cardStepSchema,
  createCardSchema,
  formatStepTarget,
  parseStepTarget,
  SCREEN_LINK_OPTIONS,
  STEP_CHECK_OPTIONS,
  STEP_KIND_OPTIONS,
  StepCheck,
  stepTargetSchema,
} from './cards';
import { StepCompletionMode, type TaskStepView } from './programs';

const step = (kind: string, target: string | null) => ({
  position: 1,
  titleAr: 'خطوة',
  kind,
  target,
});

describe('parseStepTarget', () => {
  it('accepts an analysis code, with or without a term', () => {
    expect(parseStepTarget('OPEN_ANALYSIS', 'TERM_ANALYSIS')).toEqual({
      kind: 'OPEN_ANALYSIS',
      analysis: 'TERM_ANALYSIS',
    });
    expect(parseStepTarget('OPEN_ANALYSIS', 'TERM_ANALYSIS?term=T1')).toEqual({
      kind: 'OPEN_ANALYSIS',
      analysis: 'TERM_ANALYSIS',
      term: 'T1',
    });
  });

  it('rejects unknown analyses, bad terms and missing targets', () => {
    expect(parseStepTarget('OPEN_ANALYSIS', 'ORIENT_ANALYZE')).toBeNull();
    expect(parseStepTarget('OPEN_ANALYSIS', 'TERM_ANALYSIS?term=T4')).toBeNull();
    expect(parseStepTarget('OPEN_ANALYSIS', 'TERM_ANALYSIS?term=ANNUAL')).toBeNull();
    expect(parseStepTarget('OPEN_ANALYSIS', 'TERM_ANALYSIS?year=1')).toBeNull();
    expect(parseStepTarget('OPEN_ANALYSIS', null)).toBeNull();
    expect(parseStepTarget('OPEN_ANALYSIS', '')).toBeNull();
  });

  it('accepts only known checks', () => {
    expect(parseStepTarget('CHECK', `${StepCheck.GRADES_COMPLETE}?term=T2`)).toEqual({
      kind: 'CHECK',
      check: 'grades.complete',
      term: 'T2',
    });
    expect(parseStepTarget('CHECK', 'students.imported')).toEqual({
      kind: 'CHECK',
      check: StepCheck.STUDENTS_IMPORTED,
    });
    expect(parseStepTarget('CHECK', 'interviews.logged')).toEqual({
      kind: 'CHECK',
      check: StepCheck.INTERVIEWS_LOGGED,
    });
    expect(parseStepTarget('CHECK', 'groups.created')).toEqual({
      kind: 'CHECK',
      check: StepCheck.GROUPS_CREATED,
    });
    expect(parseStepTarget('CHECK', 'grades.unknown')).toBeNull();
    expect(parseStepTarget('CHECK', null)).toBeNull();
  });

  it('needs a route starting with / for screen links', () => {
    expect(parseStepTarget('SCREEN_LINK', '/grades')).toEqual({
      kind: 'SCREEN_LINK',
      route: '/grades',
    });
    expect(parseStepTarget('SCREEN_LINK', 'grades')).toBeNull();
    expect(parseStepTarget('SCREEN_LINK', null)).toBeNull();
  });

  it('keeps free text for manual, download and lesson steps', () => {
    expect(parseStepTarget('MANUAL', null)).toEqual({ kind: 'MANUAL', text: null });
    expect(parseStepTarget('DOWNLOAD', 'form.pdf')).toEqual({ kind: 'DOWNLOAD', text: 'form.pdf' });
    expect(parseStepTarget('LESSON_PLAN', '')).toEqual({ kind: 'LESSON_PLAN', text: null });
  });

  it('round-trips through formatStepTarget', () => {
    for (const [kind, target] of [
      ['OPEN_ANALYSIS', 'STREAM_FIT?term=T3'],
      ['CHECK', 'grades.complete'],
      ['SCREEN_LINK', '/students'],
    ] as const) {
      expect(formatStepTarget(parseStepTarget(kind, target)!)).toBe(target);
    }
  });
});

describe('card step schemas', () => {
  it('stepTargetSchema flags the target path', () => {
    const r = stepTargetSchema.safeParse({ kind: 'CHECK', target: 'nope' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['target']);
    expect(stepTargetSchema.safeParse({ kind: 'CHECK', target: 'grades.complete' }).success).toBe(
      true,
    );
  });

  it('cardStepSchema validates the target per kind', () => {
    expect(cardStepSchema.safeParse(step('OPEN_ANALYSIS', 'GUIDANCE_PATHWAY')).success).toBe(true);
    // Old script codes are not analysis keys.
    expect(cardStepSchema.safeParse(step('OPEN_ANALYSIS', 'TCE002')).success).toBe(false);
    expect(cardStepSchema.safeParse(step('OPEN_ANALYSIS', 'PAST_SCHOOLINGX')).success).toBe(false);
    expect(cardStepSchema.safeParse(step('RUN_ANALYSIS', 'GUIDANCE_PATHWAY')).success).toBe(false);
    expect(cardStepSchema.safeParse(step('MANUAL', null)).success).toBe(true);
  });

  it('createCardSchema accepts runMonth and runWeek and rejects out-of-range', () => {
    const valid = createCardSchema.safeParse({
      code: 'CARD_1',
      titleAr: 'بطاقة تجريبية',
      audience: 'SECONDARY',
      runMonth: 10,
      runWeek: 2,
    });
    expect(valid.success).toBe(true);

    const badMonth = createCardSchema.safeParse({
      code: 'CARD_1',
      titleAr: 'بطاقة تجريبية',
      audience: 'SECONDARY',
      runMonth: 13,
    });
    expect(badMonth.success).toBe(false);

    const badWeek = createCardSchema.safeParse({
      code: 'CARD_1',
      titleAr: 'بطاقة تجريبية',
      audience: 'SECONDARY',
      runWeek: 5,
    });
    expect(badWeek.success).toBe(false);
  });
});

describe('step target catalogs and TaskStepView contract', () => {
  it('STEP_CHECK_OPTIONS covers every StepCheck with non-empty labelAr', () => {
    const allChecks = Object.values(StepCheck);
    expect(STEP_CHECK_OPTIONS.map((o) => o.value)).toEqual(expect.arrayContaining(allChecks));
    expect(STEP_CHECK_OPTIONS.length).toBe(allChecks.length);
    for (const option of STEP_CHECK_OPTIONS) {
      expect(option.labelAr.trim().length).toBeGreaterThan(0);
      expect(typeof option.supportsTerm).toBe('boolean');
      expect(parseStepTarget('CHECK', option.value)).not.toBeNull();
    }
  });

  it('SCREEN_LINK_OPTIONS contains valid routes with non-empty labelAr', () => {
    expect(SCREEN_LINK_OPTIONS.length).toBeGreaterThan(0);
    for (const option of SCREEN_LINK_OPTIONS) {
      expect(option.labelAr.trim().length).toBeGreaterThan(0);
      expect(parseStepTarget('SCREEN_LINK', option.value)).toEqual({
        kind: 'SCREEN_LINK',
        route: option.value,
      });
    }
  });

  it('STEP_KIND_OPTIONS covers every CardStepKind with non-empty labelAr', () => {
    const allKinds = cardStepKindSchema.options;
    expect(STEP_KIND_OPTIONS.map((o) => o.value)).toEqual(expect.arrayContaining(allKinds));
    expect(STEP_KIND_OPTIONS.length).toBe(allKinds.length);
    for (const option of STEP_KIND_OPTIONS) {
      expect(option.labelAr.trim().length).toBeGreaterThan(0);
    }
  });

  it('TaskStepView supports completionMode, autoSourceRef, and suggestedDone', () => {
    const stepView: TaskStepView = {
      position: 1,
      titleAr: 'استيراد التلاميذ',
      kind: 'CHECK',
      target: StepCheck.STUDENTS_IMPORTED,
      dependsOnPositions: [],
      doneOn: '2026-11-25',
      note: null,
      attachmentFileId: null,
      done: true,
      blocked: false,
      completionMode: StepCompletionMode.AUTO,
      autoSourceRef: 'students.imported',
      suggestedDone: false,
    };
    expect(stepView.completionMode).toBe('AUTO');
    expect(stepView.autoSourceRef).toBe('students.imported');
    expect(stepView.suggestedDone).toBe(false);
  });
});
