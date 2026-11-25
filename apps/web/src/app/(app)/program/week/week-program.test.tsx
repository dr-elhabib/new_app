import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProgramItemView, WeekView } from '@oriachad/shared';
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

const mockSchoolYears = [{ id: 1, startsOn: '2024-09-01' }];

const mockYearItems: ProgramItemView[] = [
  {
    id: 42,
    technicalCardId: 7,
    categoryCode: 'GUIDANCE',
    titleAr: 'مقابلة توجيهية 1م1',
    classIds: [],
    plannedStart: '2024-11-10',
    plannedEnd: '2024-11-14',
    status: 'PLANNED',
    statusReason: null,
    startedAt: null,
    doneAt: null,
    overdue: false,
    isPermanent: false,
    progress: { done: 0, total: 0 },
  },
];

const mockWeekData: WeekView = {
  week: 10,
  dates: ['2024-11-10', '2024-11-11', '2024-11-12', '2024-11-13', '2024-11-14'],
  holidayDays: [false, false, false, false, false],
  slots: [
    {
      id: 1,
      day: 0,
      period: 1,
      programItemId: 42,
      programItemStatus: 'PLANNED',
      classId: null,
      titleAr: 'مقابلة توجيهية 1م1',
      note: 'ملاحظة',
      isCustom: false,
    },
    {
      id: 2,
      day: 1,
      period: 3,
      programItemId: null,
      programItemStatus: null,
      classId: null,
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
      if (url === '/program/year') return mockYearItems;
      if (url.startsWith('/program/week/')) {
        if (url.includes('/auto-fill')) return { placed: 5, unplaced: [] };
        if (url.includes('/copy-previous')) return { copied: 2, skipped: 1 };
        return mockWeekData;
      }
      return {};
    });
  });

  it('renders ControlPanel, sidebar, week table and OdooCalendarView toggle', async () => {
    render(<WeekProgramPage />);

    expect(await screen.findByText('البرنامج الأسبوعي')).toBeInTheDocument();
    expect(await screen.findByText('مهام البرنامج السنوي')).toBeInTheDocument();
    expect((await screen.findAllByText('مقابلة توجيهية 1م1')).length).toBeGreaterThanOrEqual(1);

    // Toggle to calendar view
    const calViewBtn = screen.getByRole('button', { name: 'عرض التقويم' });
    fireEvent.click(calViewBtn);

    expect(await screen.findByText('مقابلة توجيهية 1م1')).toBeInTheDocument();
  });

  it('confirms auto-fill with OdooConfirmDialog', async () => {
    const user = userEvent.setup();
    render(<WeekProgramPage />);

    await screen.findAllByText('مقابلة توجيهية 1م1');

    const fillBtn = screen.getByRole('button', { name: 'ملء تلقائي' });
    await user.click(fillBtn);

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

  it('copies previous week when clicking نسخ الأسبوع السابق', async () => {
    const user = userEvent.setup();
    render(<WeekProgramPage />);

    await screen.findAllByText('مقابلة توجيهية 1م1');
    const copyBtn = screen.getByRole('button', { name: 'نسخ الأسبوع السابق' });
    await user.click(copyBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        expect.stringContaining('/copy-previous'),
        expect.objectContaining({ method: 'POST' }),
      );
    });
    expect(await screen.findByText(/نُسخت 2 حصة من الأسبوع السابق/)).toBeInTheDocument();
  });

  it('opens WeekSlotModal for manual entry from calendar view and submits a custom activity', async () => {
    const user = userEvent.setup();
    render(<WeekProgramPage />);

    await screen.findAllByText('مقابلة توجيهية 1م1');
    await user.click(screen.getByRole('button', { name: 'عرض التقويم' }));

    // Click on Sunday 2024-11-10 in the week calendar view
    const dayTen = screen.getAllByText('10').at(-1)!;
    await user.click(dayTen);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'نشاط مخصص' }));
    await user.type(screen.getByLabelText('عنوان النشاط'), 'اجتماع يدوي');
    await user.click(screen.getByRole('button', { name: 'حفظ' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        expect.stringContaining('/slots/0/2'),
        expect.objectContaining({ method: 'PUT' }),
      );
    });
  });
});
