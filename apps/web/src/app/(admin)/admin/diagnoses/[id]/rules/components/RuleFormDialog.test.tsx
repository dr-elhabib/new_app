import { render, screen, waitFor } from '@testing-library/react';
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
    await user.click(screen.getByRole('checkbox', { name: '4AM' }));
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
});
