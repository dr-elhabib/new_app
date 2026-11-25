import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FollowUpDetailPage from './page';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '1' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/casework/follow-ups/1',
  useSearchParams: () => new URLSearchParams(''),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockFollowUp = {
  id: 1,
  number: 1,
  studentId: 10,
  studentName: 'أمين بن يحيى',
  diagnosisId: 5,
  diagnosisTitle: 'صعوبة استيعاب',
  titleAr: 'المتابعة رقم 1',
  status: 'OPEN',
  openedOn: '2024-10-01',
  closedOn: null,
  lastActivityOn: '2024-11-10',
  stale: true,
};

const mockTimeline = [
  {
    kind: 'OPENED',
    date: '2024-10-01',
    titleAr: 'المتابعة رقم 1',
  },
  {
    kind: 'INTERVIEW',
    interviewId: 101,
    number: 1,
    date: '2024-10-15',
    diagnosisTitle: 'صعوبة استيعاب',
    outcome: 'CONTINUE',
  },
];

describe('Follow-up Detail Record Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      // `GET /follow-ups/:id` returns the row itself.
      if (url === '/follow-ups/1') {
        return mockFollowUp;
      }
      if (url === '/follow-ups/1/timeline') {
        return mockTimeline;
      }
      if (url === '/follow-ups/1/close') {
        return { success: true };
      }
      if (url === '/follow-ups/1') {
        return {
          ...mockFollowUp,
          titleAr: 'متابعة محدثة',
        };
      }
      return {};
    });
  });

  it('renders record inside OdooSheet with OdooStatusbar, Ribbon, and Chatter', async () => {
    render(<FollowUpDetailPage />);

    // Title and student
    expect(
      await screen.findByRole('heading', { level: 1, name: 'المتابعة رقم 1' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/أمين بن يحيى/)).toBeInTheDocument();

    // Ribbon for stale state
    expect(screen.getByText('متوقفة / بحاجة تدخل')).toBeInTheDocument();

    // Stage pipeline statusbar
    expect(screen.getByText('مفتوحة')).toBeInTheDocument();

    // Chatter activity presence
    expect(screen.getAllByText(/مقابلة رقم 1/).length).toBeGreaterThan(0);
  });

  it('opens OdooConfirmDialog and closes follow-up on submission', async () => {
    const user = userEvent.setup();
    render(<FollowUpDetailPage />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'المتابعة رقم 1' }),
    ).toBeInTheDocument();

    const closeBtn = screen.getByRole('button', { name: 'إغلاق المتابعة' });
    await user.click(closeBtn);

    // Dialog opens
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const textarea = screen.getByRole('textbox');
    await user.type(textarea, 'تم حل المشكلة بنجاح بعد 3 مقابلات');

    const confirmBtn = screen.getByRole('button', { name: 'تأكيد الإغلاق' });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/follow-ups/1/close',
        expect.objectContaining({
          method: 'POST',
        }),
      );
    });
  });

  it('opens edit dialog and submits PATCH /follow-ups/:id', async () => {
    const user = userEvent.setup();
    render(<FollowUpDetailPage />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'المتابعة رقم 1' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'تعديل' }));

    expect(screen.getByRole('heading', { name: 'تعديل المتابعة رقم 1' })).toBeInTheDocument();
    const titleInput = screen.getByLabelText(/عنوان المتابعة/);
    await user.clear(titleInput);
    await user.type(titleInput, 'متابعة محدثة');

    await user.click(screen.getByRole('button', { name: 'حفظ التعديلات' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/follow-ups/1',
        expect.objectContaining({
          method: 'PATCH',
          body: expect.stringContaining('متابعة محدثة'),
        }),
      );
    });
  });
});
