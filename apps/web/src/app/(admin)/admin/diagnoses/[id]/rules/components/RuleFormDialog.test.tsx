import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RuleFormDialog } from './RuleFormDialog';

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

describe('RuleFormDialog — term analysis', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url.includes('/preview')) return { textAr: 'معدل الفصل < 10' };
      return {};
    });
  });

  it('offers the term analysis and sends the levels the rule is limited to', async () => {
    const user = userEvent.setup();
    render(
      <RuleFormDialog
        open
        onClose={vi.fn()}
        diagnosisId={12}
        diagnosis={null}
        rule={null}
        subjects={[{ code: 'MATH', nameAr: 'الرياضيات' }]}
        onSuccess={vi.fn()}
      />,
    );

    await user.selectOptions(screen.getByLabelText('التحليل'), 'TERM_ANALYSIS');
    await user.selectOptions(screen.getByLabelText('الطور الدراسي'), 'MIDDLE');
    await user.click(screen.getByRole('checkbox', { name: 'رابعة متوسط' }));
    await user.click(screen.getByRole('button', { name: /حفظ|إنشاء/ }));

    const isCreate = ([url, init]: unknown[]) =>
      !String(url).includes('preview') && (init as { method?: string } | undefined)?.method === 'POST';
    await waitFor(() => expect(mockApiFetch.mock.calls.some(isCreate)).toBe(true));
    const create = mockApiFetch.mock.calls.find(isCreate)!;
    expect(JSON.parse((create[1] as { body: string }).body)).toMatchObject({
      analysis: 'TERM_ANALYSIS',
      schoolType: 'MIDDLE',
      levelCodes: ['4AM'],
    });
  });

  it('shows no level choice for past schooling', () => {
    render(
      <RuleFormDialog
        open
        onClose={vi.fn()}
        diagnosisId={12}
        diagnosis={null}
        rule={null}
        subjects={[]}
        onSuccess={vi.fn()}
      />,
    );
    expect(screen.queryByRole('checkbox', { name: '4AM' })).not.toBeInTheDocument();
  });

  it('sanitizes PASS_RATE and PROGRESS conditions when switching target or analysis', async () => {
    const user = userEvent.setup();
    render(
      <RuleFormDialog
        open
        onClose={vi.fn()}
        diagnosisId={12}
        diagnosis={null}
        rule={null}
        subjects={[{ code: 'MATH', nameAr: 'الرياضيات' }]}
        onSuccess={vi.fn()}
      />,
    );

    await user.selectOptions(screen.getByLabelText('التحليل'), 'TERM_ANALYSIS');
    await user.selectOptions(screen.getByLabelText('يُطبّق على'), 'CLASS');
    await user.click(screen.getByLabelText('المادة'));
    await user.click(
      within(screen.getByRole('listbox', { name: 'قائمة المؤشرات' })).getAllByRole(
        'option',
        { name: /نسبة النجاح/ },
      )[0]!,
    );
    const maxInput = screen.getByLabelText('الحد الأعلى');
    await user.clear(maxInput);
    await user.type(maxInput, '80');

    // Switching back to STUDENT disallows PASS_RATE -> resets to GENERAL_AVERAGE and clamps max to 20
    await user.selectOptions(screen.getByLabelText('يُطبّق على'), 'STUDENT');
    expect(screen.getByLabelText('المادة')).toHaveTextContent('معدل الفصل');
    expect(screen.getByLabelText('الحد الأعلى')).toHaveValue(20);

    // Selecting PROGRESS then switching back to PAST_SCHOOLING resets to SUBJECT_AVERAGE
    await user.click(screen.getByLabelText('المادة'));
    await user.click(
      within(screen.getByRole('listbox', { name: 'قائمة المؤشرات' })).getByRole(
        'option',
        { name: /تطور الرياضيات/ },
      ),
    );
    await user.selectOptions(screen.getByLabelText('التحليل'), 'PAST_SCHOOLING');
    expect(screen.getByLabelText('المادة')).toHaveTextContent('الرياضيات');
  });

  it('shows secondary streams and filters subjects by schoolType, level, and stream', async () => {
    const user = userEvent.setup();
    render(
      <RuleFormDialog
        open
        onClose={vi.fn()}
        diagnosisId={12}
        diagnosis={null}
        rule={null}
        subjects={[
          {
            code: 'MATH',
            nameAr: 'الرياضيات',
            scopes: [
              { schoolType: 'MIDDLE', levelCode: '4AM', streamCode: null },
              { schoolType: 'SECONDARY', levelCode: '2AS', streamCode: 'SE' },
              { schoolType: 'SECONDARY', levelCode: '2AS', streamCode: 'GE' },
            ],
          },
          {
            code: 'ECO',
            nameAr: 'الاقتصاد والمانجمنت',
            scopes: [{ schoolType: 'SECONDARY', levelCode: '2AS', streamCode: 'GE' }],
          },
        ]}
        onSuccess={vi.fn()}
      />,
    );

    const subjectLabels = async () => {
      await user.click(screen.getByLabelText('المادة'));
      const listbox = screen.getByRole('listbox', { name: 'قائمة المؤشرات' });
      const labels = within(listbox)
        .getAllByRole('option')
        .map((o) => o.querySelector('span')?.textContent ?? o.textContent);
      await user.click(screen.getByLabelText('المادة'));
      return labels;
    };

    await user.selectOptions(screen.getByLabelText('التحليل'), 'TERM_ANALYSIS');
    await user.selectOptions(screen.getByLabelText('الطور الدراسي'), 'MIDDLE');
    expect(screen.queryByRole('checkbox', { name: 'علوم تجريبية' })).not.toBeInTheDocument();
    expect(await subjectLabels()).not.toContain('الاقتصاد والمانجمنت');

    await user.selectOptions(screen.getByLabelText('الطور الدراسي'), 'SECONDARY');
    expect(screen.getByRole('checkbox', { name: 'علوم تجريبية' })).toBeInTheDocument();
    expect(await subjectLabels()).toContain('الاقتصاد والمانجمنت');

    await user.click(screen.getByRole('checkbox', { name: 'علوم تجريبية' }));
    expect(await subjectLabels()).not.toContain('الاقتصاد والمانجمنت');
  });

  it('lists التوجيه التدريجي and التنظيم التربوي among analyses and supports organization metrics', async () => {
    const user = userEvent.setup();
    render(
      <RuleFormDialog
        open
        onClose={vi.fn()}
        diagnosisId={12}
        diagnosis={null}
        rule={null}
        subjects={[]}
        onSuccess={vi.fn()}
      />,
    );
    expect(screen.getByRole('option', { name: 'التوجيه التدريجي' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'التنظيم التربوي' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('التحليل'), 'EDUCATIONAL_ORGANIZATION');
    await user.selectOptions(screen.getByLabelText('يُطبّق على'), 'LEVEL');
    await user.click(screen.getByLabelText('المادة'));
    await user.click(
      within(screen.getByRole('listbox', { name: 'قائمة المؤشرات' })).getByRole('option', {
        name: /الأفواج الناقصة/,
      }),
    );
    await user.click(screen.getByRole('button', { name: /حفظ|إنشاء/ }));

    const isCreate = ([url, init]: unknown[]) =>
      !String(url).includes('preview') && (init as { method?: string } | undefined)?.method === 'POST';
    await waitFor(() => expect(mockApiFetch.mock.calls.some(isCreate)).toBe(true));
    const create = mockApiFetch.mock.calls.find(isCreate)!;
    expect(JSON.parse((create[1] as { body: string }).body)).toMatchObject({
      analysis: 'EDUCATIONAL_ORGANIZATION',
      target: 'LEVEL',
      conditions: [{ metric: { kind: 'GROUP_SHORTFALL' } }],
    });
  });
});
