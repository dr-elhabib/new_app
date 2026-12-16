import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Condition } from '@oriachad/shared';
import { ConditionEditor } from './ConditionEditor';

const SUBJECTS = [{ code: 'MATH', nameAr: 'الرياضيات' }];
const general: Condition = {
  metric: { kind: 'GENERAL_AVERAGE' },
  max: { value: 10, inclusive: false },
};

const openPicker = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByLabelText('المادة'));
  return screen.getByRole('listbox', { name: 'قائمة المؤشرات' });
};

const optionLabels = (listbox: HTMLElement) =>
  within(listbox)
    .getAllByRole('option')
    .map((o) => o.querySelector('span')?.textContent ?? o.textContent);

describe('ConditionEditor', () => {
  it('past schooling for students offers only averages, named «المعدل العام»', async () => {
    const user = userEvent.setup();
    render(
      <ConditionEditor
        analysis="PAST_SCHOOLING"
        target="STUDENT"
        conditions={[general]}
        subjects={SUBJECTS}
        onChange={vi.fn()}
      />,
    );
    const listbox = await openPicker(user);
    expect(optionLabels(listbox)).toEqual(['المعدل العام', 'الرياضيات']);
  });

  it('past schooling for groups also offers pass rate', async () => {
    const user = userEvent.setup();
    render(
      <ConditionEditor
        analysis="PAST_SCHOOLING"
        target="CLASS"
        conditions={[general]}
        subjects={SUBJECTS}
        onChange={vi.fn()}
      />,
    );
    const listbox = await openPicker(user);
    expect(optionLabels(listbox)).toEqual([
      'المعدل العام',
      'الرياضيات',
      'نسبة النجاح',
      'نسبة النجاح في الرياضيات',
    ]);
  });

  it('the term analysis adds progress and pass rate, and names the average «معدل الفصل»', async () => {
    const user = userEvent.setup();
    render(
      <ConditionEditor
        analysis="TERM_ANALYSIS"
        conditions={[general]}
        subjects={SUBJECTS}
        onChange={vi.fn()}
      />,
    );
    const listbox = await openPicker(user);
    expect(optionLabels(listbox)).toEqual([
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
      <ConditionEditor
        analysis="TERM_ANALYSIS"
        conditions={[general]}
        subjects={SUBJECTS}
        onChange={onChange}
      />,
    );
    const listbox = await openPicker(user);
    await user.click(
      within(listbox).getAllByRole('option', { name: /نسبة النجاح/ })[0]!,
    );
    const next = onChange.mock.calls.at(-1)![0] as Condition[];
    expect(next[0]!.metric).toEqual({ kind: 'PASS_RATE' });

    rerender(
      <ConditionEditor
        analysis="TERM_ANALYSIS"
        conditions={next}
        subjects={SUBJECTS}
        onChange={onChange}
      />,
    );
    expect(screen.getByLabelText('الحد الأعلى')).toHaveAttribute('max', '100');
    expect(screen.getByText('%')).toBeInTheDocument();
  });

  it('progress allows negative bounds', () => {
    const drop: Condition = {
      metric: { kind: 'PROGRESS' },
      max: { value: -2, inclusive: true },
    };
    render(
      <ConditionEditor
        analysis="TERM_ANALYSIS"
        conditions={[drop]}
        subjects={SUBJECTS}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('الحد الأعلى')).toHaveAttribute('min', '-20');
    expect(screen.getByLabelText('الحد الأعلى')).toHaveValue(-2);
  });

  it('filters metrics by category pill and search query inside the picker', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ConditionEditor
        analysis="TERM_ANALYSIS"
        target="CLASS"
        conditions={[
          {
            metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' },
            max: { value: 10, inclusive: false },
          },
        ]}
        subjects={SUBJECTS}
        onChange={onChange}
      />,
    );

    const listbox = await openPicker(user);
    await user.click(within(listbox).getByRole('button', { name: 'نسبة النجاح' }));
    expect(optionLabels(listbox)).toEqual([
      'نسبة النجاح',
      'نسبة النجاح في الرياضيات',
    ]);
    await user.click(
      within(listbox).getByRole('option', { name: /نسبة النجاح في الرياضيات/ }),
    );
    const next = onChange.mock.calls.at(-1)![0] as Condition[];
    expect(next[0]!.metric).toEqual({ kind: 'PASS_RATE', subject: 'MATH' });
  });

  it('offers wish category pill and wish metrics in STREAM_FIT', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ConditionEditor
        analysis="STREAM_FIT"
        target="STUDENT"
        schoolType="MIDDLE"
        conditions={[general]}
        subjects={SUBJECTS}
        onChange={onChange}
      />,
    );

    const listbox = await openPicker(user);
    await user.click(
      within(listbox).getByRole('button', { name: 'الملمح والرغبات' }),
    );
    expect(optionLabels(listbox)).toContain('الرغبة الممنوحة');
    expect(optionLabels(listbox)).toContain('معدل ملمح الرغبة 4');
    expect(optionLabels(listbox)).not.toContain('معدل ملمح الرغبة 5');
    await user.click(
      within(listbox).getByRole('option', { name: /معدل ملمح الرغبة 1/ }),
    );
    const next = onChange.mock.calls.at(-1)![0] as Condition[];
    expect(next[0]!.metric).toEqual({ kind: 'WISH_PROFILE', wish: 1 });
  });

  it('renders single equality input for GRANTED_WISH = 0 and updates both bounds', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const eqZero: Condition = {
      metric: { kind: 'GRANTED_WISH' },
      min: { value: 0, inclusive: true },
      max: { value: 0, inclusive: true },
    };
    render(
      <ConditionEditor
        analysis="STREAM_FIT"
        target="STUDENT"
        conditions={[eqZero]}
        subjects={SUBJECTS}
        onChange={onChange}
      />,
    );

    expect(screen.getByLabelText('نوع المقارنة')).toHaveValue('eq');
    const input = screen.getByLabelText('القيمة');
    await user.clear(input);
    await user.type(input, '1');
    const next = onChange.mock.calls.at(-1)![0] as Condition[];
    expect(next[0]!.min).toEqual({ value: 1, inclusive: true });
    expect(next[0]!.max).toEqual({ value: 1, inclusive: true });
  });

  it('clamps bounds when switching from average (10..14) to GRANTED_WISH (0..10)', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const band: Condition = {
      metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' },
      min: { value: 10, inclusive: false },
      max: { value: 14, inclusive: true },
    };
    render(
      <ConditionEditor
        analysis="STREAM_FIT"
        target="STUDENT"
        conditions={[band]}
        subjects={SUBJECTS}
        onChange={onChange}
      />,
    );

    const listbox = await openPicker(user);
    await user.click(
      within(listbox).getByRole('option', { name: /الرغبة الممنوحة/ }),
    );
    const next = onChange.mock.calls.at(-1)![0] as Condition[];
    expect(next[0]!.metric).toEqual({ kind: 'GRANTED_WISH' });
    expect(next[0]!.max).toEqual({ value: 10, inclusive: true });
  });

  it('PROGRESSIVE_ORIENTATION STUDENT offers subject averages, wish profiles, progressive metrics, wish rank picker, and boolean toggle', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ConditionEditor
        analysis="PROGRESSIVE_ORIENTATION"
        target="STUDENT"
        conditions={[{ metric: { kind: 'PROPOSAL_CHANGED' }, min: { value: 1, inclusive: true } }]}
        subjects={SUBJECTS}
        onChange={onChange}
      />,
    );

    // Boolean metric renders a toggle («نعم»)
    expect(screen.getByRole('button', { name: 'نعم' })).toBeInTheDocument();

    const listbox = await openPicker(user);
    const labels = optionLabels(listbox);
    expect(labels).toContain('المعدل العام');
    expect(labels).toContain('الرياضيات');
    expect(labels).toContain('معدل ملمح الرغبة 1');
    expect(labels).toContain('الرغبة الممنوحة');
    expect(labels).toContain('تغيّر الاقتراح');
    expect(labels).toContain('تطور ملمح الرغبة');
    expect(labels).toContain('توافق الرغبة');
    expect(labels).toContain('الانتقال إلى إعادة أو مغادرة متوقعة');
    expect(labels).toContain('في الانتظار');
    expect(labels).toContain('فارق القدرة غير المستغلة');
    expect(labels).toContain('نقص مستمر في البيانات أو الرغبات');
    expect(labels).toContain('عدد تغييرات الرغبات');

    await user.click(within(listbox).getByRole('option', { name: /تطور ملمح الرغبة/ }));
    const next = onChange.mock.calls.at(-1)![0] as Condition[];
    expect(next[0]!.metric).toEqual({ kind: 'WISH_PROFILE_DELTA', wish: 1 });
  });
});
