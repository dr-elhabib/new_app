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
      // `GET /diagnoses` returns an array (DiagnosisView[]), never an object.
      if (url === '/diagnoses') return Promise.resolve([]);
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

  it('opens OdooConfirmDialog when canceling', async () => {
    const user = userEvent.setup();
    const { default: InterviewDetailPage } = await import('./page');

    render(
      <InterviewDetailPage
        params={{ id: '101' } as unknown as Promise<{ id: string }>}
      />,
    );

    await screen.findAllByText('أمين بن يحيى');

    // Open cancel confirm dialog
    const moreBtn = screen.queryByTitle('خيارات إضافية');
    if (moreBtn) {
      await user.click(moreBtn);
      const cancelItem = await screen.findByText('إلغاء المقابلة');
      await user.click(cancelItem);
    } else {
      const cancelBtn = screen.getByRole('button', { name: 'إلغاء' });
      await user.click(cancelBtn);
    }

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
      // `GET /diagnoses` returns an array (DiagnosisView[]), never an object.
      if (url === '/diagnoses') return Promise.resolve([]);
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
    expect(screen.getAllByText('بطاقة الرياضيات للتلميذ').length).toBeGreaterThan(0);

    const checkboxes = screen.getAllByLabelText(/بطاقة الرياضيات للتلميذ/);
    await user.click(checkboxes[0]!);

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

  it('origin parity: handles "بدء المقابلة" (start), tab switching, and inline saves', async () => {
    const user = userEvent.setup();
    const interviewData = {
      ...mockInterview,
      diagnosisSnapshot: {
        id: 99,
        titleAr: 'صعوبة في مادة الرياضيات',
        categoryAr: 'صعوبات تعلم',
        supports: [],
        supportStudents: [{ id: 5, nameAr: 'بطاقة الرياضيات للتلميذ' }],
        supportCounselors: [{ id: 6, nameAr: 'دليل المستشار' }],
        requiredProcedures: [{ id: 7, nameAr: 'إشعار الولي' }],
        directionSheds: [{ id: 8, nameAr: 'توجيه خارجي' }],
      },
    };

    apiFetchMock.mockImplementation((url: string, opts?: { method?: string; body?: string }) => {
      if (url === '/interviews/101' && opts?.method === 'PATCH') {
        return Promise.resolve({ ...interviewData, notes: 'ملاحظات محدثة' });
      }
      if (url === '/interviews/101') return Promise.resolve(interviewData);
      if (url === '/interviews/101/start') {
        return Promise.resolve({
          ...interviewData,
          status: 'IN_PROGRESS',
          conductedAt: new Date().toISOString(),
        });
      }
      if (url === '/interviews/101/select-supports') {
        return Promise.resolve({ success: true });
      }
      // `GET /diagnoses` returns an array (DiagnosisView[]), never an object.
      if (url === '/diagnoses') return Promise.resolve([]);
      return Promise.resolve({});
    });

    const { default: InterviewDetailPage } = await import('./page');
    render(
      <InterviewDetailPage
        params={{ id: '101' } as unknown as Promise<{ id: string }>}
      />,
    );

    await screen.findAllByText('أمين بن يحيى');

    // 1. Verify "بدء المقابلة" button exists and calls /interviews/101/start
    const startBtns = screen.getAllByRole('button', { name: /بدء المقابلة/i });
    expect(startBtns.length).toBeGreaterThan(0);
    await user.click(startBtns[startBtns.length - 1]!);

    expect(apiFetchMock).toHaveBeenCalledWith(
      '/interviews/101/start',
      expect.objectContaining({ method: 'POST' }),
    );

    // 2. Tab switching to "أعراض التشخيص والسندات الإرشادية"
    const supportsTab = screen.getByRole('tab', { name: /أعراض التشخيص والسندات الإرشادية/i });
    await user.click(supportsTab);

    // Switch to prep mode if in active display mode
    const editSupportsBtn = screen.queryByRole('button', { name: /تعديل السندات/i });
    if (editSupportsBtn) {
      await user.click(editSupportsBtn);
    }

    // Verify sections in Tab 2
    expect(screen.getByText('سندات المستشار')).toBeInTheDocument();
    const counselorItem = screen.getByText('دليل المستشار');
    expect(counselorItem).toBeInTheDocument();
    await user.click(counselorItem);

    // Click "حفظ السندات المختارة"
    const saveSupportsBtn = screen.getByRole('button', { name: /حفظ السندات المختارة/i });
    await user.click(saveSupportsBtn);

    expect(apiFetchMock).toHaveBeenCalledWith(
      '/interviews/101/select-supports',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"diagnosisId":99'),
      }),
    );

    // 3. Tab switching to "الملاحظات والنتائج"
    const notesTab = screen.getByRole('tab', { name: /الملاحظات والنتائج/i });
    await user.click(notesTab);

    expect(screen.getByText('ملاحظات المستشار وسير المقابلة')).toBeInTheDocument();

    const saveNotesBtn = screen.getByRole('button', { name: /حفظ الملاحظات/i });
    await user.click(saveNotesBtn);

    expect(apiFetchMock).toHaveBeenCalledWith(
      '/interviews/101',
      expect.objectContaining({
        method: 'PATCH',
      }),
    );
  });
});
