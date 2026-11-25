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
    expect(screen.getByText('13.88')).toBeInTheDocument();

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

  it('treats unentered subjects as 0 in student average without showing 0 in empty cells', async () => {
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
            },
          ],
        };
      }
      return {};
    });

    render(<GradeGridPage />);
    expect(await screen.findByText('تلميذ تجريبي')).toBeInTheDocument();

    // (10*5 + 0*5) / 10 = 5.00
    expect(screen.getAllByText('5.00').length).toBeGreaterThan(0);
    // Subject averages in class footer: PHIL = 10.00, AR = 0.00
    expect(screen.getByText('10.00')).toBeInTheDocument();
    expect(screen.getByText('0.00')).toBeInTheDocument();

    // Empty AR cell should remain empty (not '0')
    const arInput = screen.getByLabelText('علامة تلميذ تجريبي في عربية');
    expect(arInput).toHaveValue('');
  });
});
