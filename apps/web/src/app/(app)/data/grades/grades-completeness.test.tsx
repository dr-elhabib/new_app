import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GradesCompletenessPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/data/grades',
  useSearchParams: () => new URLSearchParams(''),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockCompletenessData = {
  locked: true,
  classes: [
    {
      classId: 1,
      classCode: '1AM1',
      percent: 85,
      subjectsComplete: 10,
      subjectsTotal: 12,
      missingSubjects: ['رياضيات', 'فيزياء'],
    },
    {
      classId: 2,
      classCode: '4AM2',
      percent: 100,
      subjectsComplete: 12,
      subjectsTotal: 12,
      missingSubjects: [],
    },
  ],
};

describe('Grades Completeness Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url.startsWith('/grades/completeness')) return mockCompletenessData;
      if (url === '/grades/unlock') return { success: true };
      if (url === '/grades/lock') return { success: true };
      return {};
    });
  });

  it('renders ControlPanel, OdooStatusbar, and OdooProgressBar', async () => {
    render(<GradesCompletenessPage />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'لوحة اكتمال النقاط واعتماد الفصل' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('أولى متوسط 1')).toBeInTheDocument();
    expect(screen.getByText('رابعة متوسط 2')).toBeInTheDocument();

    // Lock status in statusbar
    expect(screen.getByText('معتمد ومقفل')).toBeInTheDocument();
  });

  it('confirms unlocking with OdooConfirmDialog', async () => {
    const user = userEvent.setup();
    render(<GradesCompletenessPage />);

    await screen.findByText('أولى متوسط 1');

    const unlockBtn = screen.getByRole('button', { name: 'إلغاء الاعتماد' });
    await user.click(unlockBtn);

    // OdooConfirmDialog opens
    expect(
      screen.getByText('عند إلغاء الاعتماد، سيُتاح تعديل كشف النقاط واستيراد ملفات جديدة لهذا الفصل.'),
    ).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: 'تأكيد إلغاء الاعتماد' });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/grades/unlock',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('toggles to list view and displays OdooListView table', async () => {
    render(<GradesCompletenessPage />);

    await screen.findByText('أولى متوسط 1');

    const listViewBtn = screen.getByRole('button', { name: 'عرض الجدول' });
    fireEvent.click(listViewBtn);

    // Columns of OdooListView
    expect(screen.getByText('القسم')).toBeInTheDocument();
    expect(screen.getByText('نسبة الاكتمال')).toBeInTheDocument();
  });
});
