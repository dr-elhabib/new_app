import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PastSchoolingPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/analyses/past-schooling',
  useSearchParams: () => new URLSearchParams(''),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockPastSchoolingData = {
  readiness: [],
  rules: [
    { id: 1, textAr: 'معدل أقل من 10 في الرياضيات' },
  ],
  result: {
    noData: { studentIds: [10, 11] },
    byDiagnosis: [
      {
        diagnosis: {
          id: 1,
          titleAr: 'صعوبات تعلم الرياضيات',
          categoryAr: 'صعوبات أكاديمية',
          supports: [{ key: 'support-1', titleAr: 'دروس استدراكية' }],
        },
        students: [
          {
            studentId: 101,
            nameAr: 'أمين بن يحيى',
            whyAr: ['المعدل السنوي 8.5/20'],
          },
        ],
        others: [],
      },
    ],
    proposedGroups: [],
    findings: [
      {
        ruleId: 1,
        target: { kind: 'STUDENT', id: 101, labelAr: 'أمين بن يحيى' },
        diagnosis: { id: 1, titleAr: 'صعوبات تعلم الرياضيات' },
        whyAr: 'المعدل السنوي 8.5/20',
      },
      {
        ruleId: 1,
        target: { kind: 'CLASS', id: 201, labelAr: '4م1' },
        diagnosis: { id: 1, titleAr: 'صعوبات تعلم الرياضيات' },
        whyAr: 'نسبة الاستيعاب منخفضة',
      },
    ],
  },
};

describe('Past Schooling Analysis Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockResolvedValue(mockPastSchoolingData);
  });

  it('renders ControlPanel, OdooStatButtons, and OdooNotebook with OdooListView', async () => {
    render(<PastSchoolingPage />);

    // Title and stats
    expect(
      await screen.findByRole('heading', { level: 1, name: 'الماضي الدراسي' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('تلاميذ معنيون')).toBeInTheDocument();
    expect(screen.getByText('بلا نتائج السنة الماضية')).toBeInTheDocument();

    // Notebook tabs
    expect(screen.getByRole('tab', { name: /تلميذ/ })).toBeInTheDocument();
    const classTab = screen.getByRole('tab', { name: /قسم/ });
    expect(classTab).toBeInTheDocument();

    // Student tab list content
    expect(screen.getAllByText('أمين بن يحيى').length).toBeGreaterThan(0);

    // Switch to Class tab
    fireEvent.click(classTab);
    expect(screen.getByText('4م1')).toBeInTheDocument();
    expect(screen.getByText('نسبة الاستيعاب منخفضة')).toBeInTheDocument();
  });
});
