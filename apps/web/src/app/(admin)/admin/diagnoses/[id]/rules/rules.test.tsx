import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnalysisRuleView, DiagnosisView } from '@oriachad/shared';
import DiagnosisRulesPage from './page';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '12' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/admin/diagnoses/12/rules',
  useSearchParams: () => new URLSearchParams(''),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
}));

const mockDiagnosis: DiagnosisView = {
  id: 12,
  categoryAr: 'صعوبات التعلم',
  titleAr: 'صعوبة استيعاب الرياضيات',
  descriptionAr: null,
  version: 1,
  supports: [],
  supportStudents: [],
  supportCounselors: [],
  requiredProcedures: [],
  directionSheds: [],
};

const mockRules: AnalysisRuleView[] = [
  {
    id: 1,
    analysis: 'PAST_SCHOOLING',
    schoolType: 'ALL',
    target: 'STUDENT',
    combine: 'OR',
    conditions: [
      {
        metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' },
        min: { value: 0, inclusive: true },
        max: { value: 10, inclusive: false },
      },
    ],
    diagnosisId: 12,
    diagnosisTitleAr: 'صعوبة استيعاب الرياضيات',
    diagnosisCategoryAr: 'صعوبات التعلم',
    proposeGroup: true,
    levelCodes: [],
    textAr: '0 ≤ معدل الرياضيات < 10',
  },
];

describe('Admin Diagnosis Rules Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === '/admin/diagnoses/12') return mockDiagnosis;
      if (url.startsWith('/admin/analysis-rules/subjects')) {
        return [{ code: 'MATH', nameAr: 'الرياضيات' }];
      }
      if (url === '/admin/analysis-rules/preview') {
        return { textAr: '10 < معدل الرياضيات ≤ 14' };
      }
      if (url.startsWith('/admin/analysis-rules') && (!init?.method || init.method === 'GET')) {
        return mockRules;
      }
      if (url === '/admin/analysis-rules' && init?.method === 'POST') {
        return { ...mockRules[0], id: 2 };
      }
      return {};
    });
  });

  it('renders header, registered rules card, badges, Arabic description, and formula pill', async () => {
    render(<DiagnosisRulesPage />);

    expect(
      await screen.findByRole('heading', {
        name: /شروط اقتراح: صعوبة استيعاب الرياضيات/,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText('الشروط المسجلة (1)')).toBeInTheDocument();
    expect(
      screen.getByText('الرياضيات محصورة أكبر أو يساوي 0 وأقل من 10 نقطة'),
    ).toBeInTheDocument();
    expect(screen.getByText('0 ≤ معدل الرياضيات < 10')).toBeInTheDocument();
    expect(screen.getByText('اقتراح فوج تلقائي')).toBeInTheDocument();
  });

  it('opens RuleFormDialog, adds a condition, and creates a rule', async () => {
    const user = userEvent.setup();
    render(<DiagnosisRulesPage />);

    await screen.findByText('0 ≤ معدل الرياضيات < 10');

    await user.click(
      screen.getByRole('button', { name: 'إضافة شرط اقتراح جديد' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'إضافة شرط اقتراح جديد' }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'إضافة حد شرطي جديد' }),
    );
    expect(screen.getAllByLabelText('المادة').length).toBe(2);

    await user.click(screen.getByRole('button', { name: 'حفظ الشرط' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/admin/analysis-rules',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
