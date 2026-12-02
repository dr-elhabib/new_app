import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GradeGridPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/data/grades/grid',
  useSearchParams: () => new URLSearchParams(''),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockClasses = [
  { id: 1, code: '2AS-LP1', level: '2AS', specialty: 'LP' },
  { id: 2, code: '1AS-S1', level: '1AS', specialty: 'S' },
];

const mockGridData = {
  subjects: [
    { code: 'PHIL', nameAr: 'فلسفة', coefficient: 5 },
    { code: 'AR', nameAr: 'عربية', coefficient: 5 },
    { code: 'MATH', nameAr: 'رياضيات', coefficient: 2 },
  ],
  rows: [
    {
      studentId: 101,
      fullName: 'كحلة محمد الحبيب',
      marks: {
        PHIL: 14.5,
        AR: 15,
        MATH: 9.5,
      },
    },
    {
      studentId: 102,
      fullName: 'كحلة احمد',
      marks: {
        PHIL: 11,
        AR: 12.5,
        MATH: 8,
      },
    },
  ],
};

describe('GradeGridPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/classes') return mockClasses;
      if (url.startsWith('/grades?classId=')) return mockGridData;
      if (url === '/grades/batch') return { updated: 1 };
      return {};
    });
  });

  it('renders breadcrumbs, title, class and term controls, and grade table', async () => {
    render(<GradeGridPage />);

    // Title & breadcrumbs
    expect(await screen.findByRole('heading', { name: 'جدول النقاط العام' })).toBeInTheDocument();
    expect(screen.getByText('لوحة اكتمال النقاط')).toBeInTheDocument();
    expect(screen.getByText('استيراد كشف النقاط (إكسل)')).toBeInTheDocument();

    // Student names
    expect(await screen.findByText('كحلة محمد الحبيب')).toBeInTheDocument();
    expect(screen.getByText('كحلة احمد')).toBeInTheDocument();

    // Subject headers with Arabic names & coefficients (no code abbreviations)
    expect(screen.getByText('فلسفة')).toBeInTheDocument();
    expect(screen.getAllByText(/م: 5/).length).toBeGreaterThan(0);
    expect(screen.getByText('عربية')).toBeInTheDocument();
    expect(screen.getByText('رياضيات')).toBeInTheDocument();

    // Student 1 Average: (14.5*5 + 15*5 + 9.5*2) / 12 = (72.5 + 75 + 19) / 12 = 166.5 / 12 = 13.88
    // With no official average, the computed one is shown in the average cell.
    expect(screen.getByLabelText('المعدل الفصلي الرسمي لـ كحلة محمد الحبيب')).toHaveAttribute(
      'placeholder',
      '13.88',
    );
    expect(screen.getAllByText('محسوب')).toHaveLength(2);

    // Footer row: Class Average
    expect(screen.getByText('معدل القسم')).toBeInTheDocument();
  });

  it('edits a mark and saves the batch change', async () => {
    const user = userEvent.setup();
    render(<GradeGridPage />);

    await screen.findByText('كحلة محمد الحبيب');

    // Find the math input for first student (initial value 9.5)
    const inputs = screen.getAllByRole('textbox');
    // Math input is the 3rd subject input
    const mathInput = inputs.find((i) => (i as HTMLInputElement).value === '9.5');
    expect(mathInput).toBeDefined();

    if (mathInput) {
      await user.clear(mathInput);
      await user.type(mathInput, '16');

      // Now dirty save button is active
      const saveBtn = screen.getByRole('button', { name: /حفظ التعديلات/ });
      expect(saveBtn).not.toBeDisabled();

      await user.click(saveBtn);

      await waitFor(() => {
        expect(mockApiFetch).toHaveBeenCalledWith(
          '/grades/batch',
          expect.objectContaining({
            method: 'PUT',
          }),
        );
      });
    }
  });

  it('switches term using segmented control', async () => {
    const user = userEvent.setup();
    render(<GradeGridPage />);

    await screen.findByText('الفصل الأول');
    const t2Btn = screen.getByRole('button', { name: 'الفصل الثاني' });

    await user.click(t2Btn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(expect.stringContaining('term=T2'));
    });
  });

  it('supports typing decimal marks like 12.5 without stripping the decimal point', async () => {
    const user = userEvent.setup();
    render(<GradeGridPage />);

    await screen.findByText('كحلة محمد الحبيب');
    const mathInput = screen.getByLabelText('علامة كحلة محمد الحبيب في رياضيات');

    await user.clear(mathInput);
    await user.type(mathInput, '12.5');

    expect(mathInput).toHaveValue('12.5');
  });

  it('leaves an unentered subject out of the averages instead of counting it as 0 (decision D1)', async () => {
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/classes') return mockClasses;
      if (url.startsWith('/grades?classId=')) {
        return {
          subjects: [
            { code: 'PHIL', nameAr: 'فلسفة', coefficient: 5 },
            { code: 'AR', nameAr: 'عربية', coefficient: 5 },
          ],
          rows: [
            {
              studentId: 201,
              fullName: 'تلميذ تجريبي',
              marks: { PHIL: 10 },
              average: null,
            },
          ],
        };
      }
      return {};
    });

    render(<GradeGridPage />);
    expect(await screen.findByText('تلميذ تجريبي')).toBeInTheDocument();

    // The partial average (PHIL only) is a hint, marked incomplete, never (10*5 + 0*5) / 10 = 5.00.
    const averageInput = screen.getByLabelText('المعدل الفصلي الرسمي لـ تلميذ تجريبي');
    expect(averageInput).toHaveValue('');
    expect(averageInput).toHaveAttribute('placeholder', '10.00');
    expect(screen.getByText('ناقص')).toBeInTheDocument();
    expect(screen.queryByText('5.00')).not.toBeInTheDocument();
    // Class footer: PHIL = 10.00; AR has no mark, so no average rather than 0.00.
    expect(screen.queryByText('0.00')).not.toBeInTheDocument();

    // Empty AR cell should remain empty (not '0')
    const arInput = screen.getByLabelText('علامة تلميذ تجريبي في عربية');
    expect(arInput).toHaveValue('');
  });

  it('shows the official imported average, and flags it when the marks give another one', async () => {
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/classes') return mockClasses;
      if (url.startsWith('/grades?classId=')) {
        return {
          ...mockGridData,
          rows: [
            { ...mockGridData.rows[0], average: { value: 13.9, source: 'IMPORTED' } },
            { ...mockGridData.rows[1], average: { value: 15, source: 'IMPORTED' } },
          ],
        };
      }
      return {};
    });

    render(<GradeGridPage />);
    await screen.findByText('كحلة محمد الحبيب');

    // Student 1: official 13.9 vs computed 13.875 → within tolerance.
    expect(screen.getByLabelText('المعدل الفصلي الرسمي لـ كحلة محمد الحبيب')).toHaveValue('13.9');
    // Student 2: official 15 vs computed (11*5 + 12.5*5 + 8*2) / 12 = 11.13 → mismatch.
    expect(screen.getByLabelText('المعدل الفصلي الرسمي لـ كحلة احمد')).toHaveValue('15');
    expect(screen.getByText('رسمي (مستورد)')).toBeInTheDocument();
    expect(screen.getByText('رسمي (مستورد) ⚠')).toBeInTheDocument();
    expect(screen.getByText('المعدل المحسوب من العلامات: 11.13')).toBeInTheDocument();
  });

  it('saves a typed official average with the batch', async () => {
    const user = userEvent.setup();
    render(<GradeGridPage />);
    await screen.findByText('كحلة محمد الحبيب');

    const averageInput = screen.getByLabelText('المعدل الفصلي الرسمي لـ كحلة احمد');
    await user.type(averageInput, '11.5');
    expect(averageInput).toHaveValue('11.5');

    await user.click(screen.getByRole('button', { name: /حفظ التعديلات/ }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/grades/batch', expect.objectContaining({ method: 'PUT' }));
    });
    const call = mockApiFetch.mock.calls.find(([url]) => url === '/grades/batch')!;
    expect(JSON.parse((call[1] as { body: string }).body)).toEqual({
      term: 'T1',
      changes: [],
      averages: [{ studentId: 102, value: 11.5 }],
    });
  });
});
