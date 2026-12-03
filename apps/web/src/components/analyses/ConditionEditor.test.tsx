import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Condition } from '@oriachad/shared';
import { ConditionEditor } from './ConditionEditor';

const SUBJECTS = [{ code: 'MATH', nameAr: 'الرياضيات' }];
const general: Condition = { metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } };

const optionLabels = () =>
  Array.from(screen.getByLabelText('المادة').querySelectorAll('option')).map((o) => o.textContent);

describe('ConditionEditor', () => {
  it('past schooling for students offers only averages, named «المعدل العام»', () => {
    render(<ConditionEditor analysis="PAST_SCHOOLING" target="STUDENT" conditions={[general]} subjects={SUBJECTS} onChange={vi.fn()} />);
    expect(optionLabels()).toEqual(['المعدل العام', 'الرياضيات']);
  });

  it('past schooling for groups also offers pass rate', () => {
    render(<ConditionEditor analysis="PAST_SCHOOLING" target="CLASS" conditions={[general]} subjects={SUBJECTS} onChange={vi.fn()} />);
    expect(optionLabels()).toEqual(['المعدل العام', 'الرياضيات', 'نسبة النجاح', 'نسبة النجاح في الرياضيات']);
  });

  it('the term analysis adds progress and pass rate, and names the average «معدل الفصل»', () => {
    render(<ConditionEditor analysis="TERM_ANALYSIS" conditions={[general]} subjects={SUBJECTS} onChange={vi.fn()} />);
    expect(optionLabels()).toEqual([
      'معدل الفصل',
      'الرياضيات',
      'تطور معدل الفصل',
      'تطور الرياضيات',
      'نسبة النجاح',
      'نسبة النجاح في الرياضيات',
    ]);
  });

  it('choosing pass rate sets the bounds to 0–100 % and emits the metric', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <ConditionEditor analysis="TERM_ANALYSIS" conditions={[general]} subjects={SUBJECTS} onChange={onChange} />,
    );
    await user.selectOptions(screen.getByLabelText('المادة'), 'نسبة النجاح');
    const next = onChange.mock.calls.at(-1)![0] as Condition[];
    expect(next[0]!.metric).toEqual({ kind: 'PASS_RATE' });

    rerender(<ConditionEditor analysis="TERM_ANALYSIS" conditions={next} subjects={SUBJECTS} onChange={onChange} />);
    expect(screen.getByLabelText('الحد الأعلى')).toHaveAttribute('max', '100');
    expect(screen.getByText('%')).toBeInTheDocument();
  });

  it('progress allows negative bounds', () => {
    const drop: Condition = { metric: { kind: 'PROGRESS' }, max: { value: -2, inclusive: true } };
    render(<ConditionEditor analysis="TERM_ANALYSIS" conditions={[drop]} subjects={SUBJECTS} onChange={vi.fn()} />);
    expect(screen.getByLabelText('الحد الأعلى')).toHaveAttribute('min', '-20');
    expect(screen.getByLabelText('الحد الأعلى')).toHaveValue(-2);
  });

  it('prefilters metrics when choosing a metric type in term analysis', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ConditionEditor
        analysis="TERM_ANALYSIS"
        target="CLASS"
        conditions={[{ metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, max: { value: 10, inclusive: false } }]}
        subjects={SUBJECTS}
        onChange={onChange}
      />,
    );

    await user.selectOptions(screen.getByLabelText('نوع المؤشر'), 'PASS_RATE');
    expect(optionLabels()).toEqual(['نسبة النجاح', 'نسبة النجاح في الرياضيات']);
    const next = onChange.mock.calls.at(-1)![0] as Condition[];
    expect(next[0]!.metric).toEqual({ kind: 'PASS_RATE', subject: 'MATH' });
  });
});
