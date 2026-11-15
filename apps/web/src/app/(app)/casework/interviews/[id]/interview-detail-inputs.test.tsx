import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiFetchMock = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/casework/interviews/101',
}));

vi.mock('@/lib/session', () => ({
  useSession: () => ({
    session: { user: { id: 1, name: 'مستشار التوجيه' } },
  }),
}));

const mockInterview = {
  id: 101,
  number: 101,
  formattedNumber: '101',
  kind: 'INDIVIDUAL' as const,
  scheduledAt: '2024-11-14T09:00:00Z',
  conductedAt: null,
  status: 'SCHEDULED' as const,
  outcome: null,
  notes: null,
  confidentialNotes: null,
  nextStep: null,
  studentId: 42,
  student: {
    id: 42,
    fullName: 'أمين بن يحيى',
    classCode: '4م1',
  },
  tickedSupportKeys: [],
  diagnosisSnapshot: {
    categoryKey: 'academic',
    categoryTitleAr: 'صعوبات تعلم',
    itemKey: 'math',
    itemTitleAr: 'صعوبة في مادة الرياضيات',
    supports: [{ key: 'support-1', titleAr: 'دعم نفسي وتربوي' }],
  },
};

describe('Interview Detail Inputs Integration (Odoo Primitives)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiFetchMock.mockImplementation((url: string) => {
      if (url === '/interviews/101') return Promise.resolve(mockInterview);
      if (url === '/interviews/101/conduct') {
        return Promise.resolve({
          ...mockInterview,
          status: 'COMPLETED',
          conductedAt: new Date().toISOString(),
          outcome: 'CONTINUE',
          notes: 'ملاحظات المشاهدة والمتابعة',
          nextStep: 'جلسة تقييم لاحقة',
        });
      }
      if (url === '/interviews/101/cancel') {
        return Promise.resolve({
          ...mockInterview,
          status: 'CANCELLED',
        });
      }
      return Promise.resolve({});
    });
  });

  it('renders conduct modal with OdooBadgeSelect, OdooMany2ManyCheckboxes, and OdooTextarea and submits successfully', async () => {
    const user = userEvent.setup();
    const { default: InterviewDetailPage } = await import('./page');

    render(
      <InterviewDetailPage
        params={{ id: '101' } as unknown as Promise<{ id: string }>}
      />,
    );

    // Wait for interview details to load
    const studentNames = await screen.findAllByText('أمين بن يحيى');
    expect(studentNames.length).toBeGreaterThan(0);

    // Open conduct modal
    const openConductBtn = screen.getByRole('button', { name: 'تسجيل الإنجاز' });
    await user.click(openConductBtn);

    const modalTitle = screen.getByRole('heading', { name: 'تسجيل إنجاز المقابلة' });
    expect(modalTitle).toBeInTheDocument();

    // Verify OdooBadgeSelect options exist
    const continueRadio = screen.getByRole('radio', { name: 'متابعة' });
    expect(continueRadio).toBeInTheDocument();
    await user.click(continueRadio);
    expect(continueRadio).toHaveAttribute('aria-checked', 'true');

    // Type in OdooTextarea fields
    const textareas = screen.getAllByRole('textbox');
    expect(textareas.length).toBeGreaterThanOrEqual(2);

    await user.type(textareas[0]!, 'ملاحظات المشاهدة والمتابعة');
    await user.type(textareas[textareas.length - 1]!, 'جلسة تقييم لاحقة');

    // Submit via form submit button
    const submitBtns = screen.getAllByRole('button', { name: 'تسجيل الإنجاز' });
    const modalSubmitBtn = submitBtns[submitBtns.length - 1]!;
    await user.click(modalSubmitBtn);

    expect(apiFetchMock).toHaveBeenCalledWith(
      '/interviews/101/conduct',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"outcome":"CONTINUE"'),
      }),
    );
  }, 15000);

  it('opens OdooConfirmDialog when canceling and renders OdooSignature pad', async () => {
    const user = userEvent.setup();
    const { default: InterviewDetailPage } = await import('./page');

    render(
      <InterviewDetailPage
        params={{ id: '101' } as unknown as Promise<{ id: string }>}
      />,
    );

    await screen.findAllByText('أمين بن يحيى');

    // Signature pad exists
    expect(screen.getByLabelText('توقيع إلكتروني')).toBeInTheDocument();

    // Open cancel confirm dialog
    const cancelBtn = screen.getByRole('button', { name: 'إلغاء' });
    await user.click(cancelBtn);

    expect(
      screen.getByText('هل أنت متأكد من رغبتك في إلغاء هذه المقابلة؟ لن تتمكن من التراجع عن هذه الخطوة.'),
    ).toBeInTheDocument();

    const confirmCancelBtn = screen.getByRole('button', { name: 'تأكيد الإلغاء' });
    await user.click(confirmCancelBtn);

    expect(apiFetchMock).toHaveBeenCalledWith(
      '/interviews/101/cancel',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('renders resource checkboxes in conduct modal and displays them when done', async () => {
    const user = userEvent.setup();
    const interviewWithResources = {
      ...mockInterview,
      diagnosisSnapshot: {
        ...mockInterview.diagnosisSnapshot,
        titleAr: 'صعوبة في مادة الرياضيات',
        categoryAr: 'صعوبات تعلم',
        supportStudents: [{ id: 5, nameAr: 'بطاقة الرياضيات للتلميذ' }],
        supportCounselors: [{ id: 6, nameAr: 'دليل المستشار' }],
        requiredProcedures: [{ id: 7, nameAr: 'إشعار الولي' }],
        directionSheds: [{ id: 8, nameAr: 'توجيه خارجي' }],
      },
    };

    apiFetchMock.mockImplementation((url: string) => {
      if (url === '/interviews/101') return Promise.resolve(interviewWithResources);
      if (url === '/interviews/101/conduct') {
        return Promise.resolve({
          ...interviewWithResources,
          status: 'DONE',
          outcome: 'RESOLVED',
          selectedResourceIds: {
            supportStudentIds: [5],
            supportCounselorIds: [6],
            requiredProcedureIds: [7],
            directionShedIds: [8],
          },
        });
      }
      return Promise.resolve({});
    });

    const { default: InterviewDetailPage } = await import('./page');
    render(
      <InterviewDetailPage
        params={{ id: '101' } as unknown as Promise<{ id: string }>}
      />,
    );

    await screen.findAllByText('أمين بن يحيى');

    // Open conduct modal
    const openConductBtn = screen.getByRole('button', { name: 'تسجيل الإنجاز' });
    await user.click(openConductBtn);

    // Verify resource checkboxes exist in modal
    expect(screen.getByText('دعامات التلميذ المنفذة')).toBeInTheDocument();
    expect(screen.getByText('بطاقة الرياضيات للتلميذ')).toBeInTheDocument();

    const checkbox = screen.getByLabelText(/بطاقة الرياضيات للتلميذ/);
    await user.click(checkbox);

    // Submit conduct
    const submitBtns = screen.getAllByRole('button', { name: 'تسجيل الإنجاز' });
    await user.click(submitBtns[submitBtns.length - 1]!);

    expect(apiFetchMock).toHaveBeenCalledWith(
      '/interviews/101/conduct',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"supportStudentIds":[5]'),
      }),
    );
  });
});
