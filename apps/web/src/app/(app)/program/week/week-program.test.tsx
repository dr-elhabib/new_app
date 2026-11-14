import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WeekProgramPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/program/week',
  useSearchParams: () => new URLSearchParams(''),
}));

vi.mock('@/lib/session', () => ({
  useSession: () => ({ session: { currentYearId: 1 } }),
  getSelectedYearId: () => 1,
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockSchoolYears = [
  { id: 1, startsOn: '2024-09-01' },
];

const mockWeekData = {
  week: 10,
  dates: ['2024-11-10', '2024-11-11', '2024-11-12', '2024-11-13', '2024-11-14'],
  holidayDays: [false, false, false, false, false],
  slots: [
    {
      day: 0,
      period: 1,
      titleAr: 'مقابلة توجيهية 1م1',
      note: 'ملاحظة',
      isCustom: false,
    },
    {
      day: 1,
      period: 3,
      titleAr: 'حصة إعلام وتوجيه 4م2',
      note: null,
      isCustom: true,
    },
  ],
};

describe('Weekly Program Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/school-years') return mockSchoolYears;
      if (url.startsWith('/program/week/')) {
        if (url.includes('/auto-fill')) {
          return { placed: 5, unplaced: [] };
        }
        return mockWeekData;
      }
      return {};
    });
  });

  it('renders ControlPanel, week table and OdooCalendarView toggle', async () => {
    render(<WeekProgramPage />);

    expect(await screen.findByText('البرنامج الأسبوعي')).toBeInTheDocument();
    expect(await screen.findByText('مقابلة توجيهية 1م1')).toBeInTheDocument();

    // Toggle to calendar view
    const calViewBtn = screen.getByRole('button', { name: 'عرض التقويم' });
    fireEvent.click(calViewBtn);

    // Event should be displayed in calendar
    expect(await screen.findByText('مقابلة توجيهية 1م1')).toBeInTheDocument();
  });

  it('confirms auto-fill with OdooConfirmDialog', async () => {
    const user = userEvent.setup();
    render(<WeekProgramPage />);

    await screen.findByText('مقابلة توجيهية 1م1');

    const fillBtn = screen.getByRole('button', { name: 'ملء تلقائي' });
    await user.click(fillBtn);

    // Confirmation dialog appears
    expect(
      screen.getByText('سيقوم النظام بجدولة الأنشطة تلقائياً في الساعات الشاغرة للأسبوع الحالي وفق الإسناد التربوي.'),
    ).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: 'بدء الملء التلقائي' });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        expect.stringContaining('/auto-fill'),
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
