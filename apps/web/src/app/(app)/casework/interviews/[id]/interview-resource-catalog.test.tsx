import { render, screen, waitFor } from '@testing-library/react';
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

const mockInterviewWithDiagnosis = {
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
  selectedResourceIds: {
    supportStudentIds: [1],
    supportCounselorIds: [10],
    requiredProcedureIds: [100],
    directionShedIds: [1000],
  },
  diagnosisSnapshot: {
    id: 99,
    categoryKey: 'academic',
    categoryTitleAr: 'صعوبات تعلم',
    titleAr: 'صعوبة في مادة الرياضيات',
    supportStudents: [{ id: 1, nameAr: 'سند تلميذ افتراضي', fileType: 'PDF' }],
    supportCounselors: [{ id: 10, nameAr: 'سند مستشار افتراضي', fileType: 'PDF' }],
    requiredProcedures: [{ id: 100, nameAr: 'إجراء افتراضي' }],
    directionSheds: [{ id: 1000, nameAr: 'توجيه افتراضي' }],
  },
};

describe('Interview Resource Catalog Integration for all 4 categories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiFetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url === '/interviews/101') {
        return Promise.resolve(mockInterviewWithDiagnosis);
      }
      if (url === '/admin/support-students' && !init?.method) {
        return Promise.resolve([
          { id: 1, nameAr: 'سند تلميذ افتراضي', fileType: 'PDF' },
          { id: 2, nameAr: 'سند تلميذ من الكتالوج', fileType: 'PDF' },
        ]);
      }
      if (url === '/admin/support-counselors' && !init?.method) {
        return Promise.resolve([
          { id: 10, nameAr: 'سند مستشار افتراضي', fileType: 'PDF' },
          { id: 11, nameAr: 'دليل المقابلة الإرشادية المقترح', fileType: 'PDF' },
        ]);
      }
      if (url === '/admin/required-procedures' && !init?.method) {
        return Promise.resolve([
          { id: 100, nameAr: 'إجراء افتراضي' },
          { id: 101, nameAr: 'إجراء تنسيقي مع الفريق التربوي' },
        ]);
      }
      if (url === '/admin/direction-sheds' && !init?.method) {
        return Promise.resolve([
          { id: 1000, nameAr: 'توجيه افتراضي' },
          { id: 1001, nameAr: 'توجيه إرشادي نحو الاستقلالية' },
        ]);
      }
      if (url === '/admin/support-counselors' && init?.method === 'POST') {
        const body = JSON.parse(init.body as string);
        return Promise.resolve({
          id: 999,
          nameAr: body.nameAr,
          fileType: body.fileType,
          isPublished: false,
        });
      }
      if (url === '/admin/required-procedures' && init?.method === 'POST') {
        const body = JSON.parse(init.body as string);
        return Promise.resolve({
          id: 888,
          nameAr: body.nameAr,
        });
      }
      // `GET /diagnoses` returns an array (DiagnosisView[]), never an object.
      if (url === '/diagnoses') return Promise.resolve([]);
      return Promise.resolve({});
    });
  });

  it('can open catalog dialog for counselor supports, procedure, and direction and select/create items', async () => {
    const user = userEvent.setup();
    const { default: InterviewDetailPage } = await import('./page');

    render(
      <InterviewDetailPage
        params={{ id: '101' } as unknown as Promise<{ id: string }>}
      />,
    );

    // Wait for interview details to load
    await screen.findByText('أمين بن يحيى');

    // Go to supports tab
    const supportsTab = screen.getByRole('tab', { name: /أعراض التشخيص والسندات الإرشادية/i });
    await user.click(supportsTab);

    // Switch to PREP mode if in ACTIVE display mode
    const editSupportsBtn = screen.queryByRole('button', { name: /تعديل السندات/i });
    if (editSupportsBtn) {
      await user.click(editSupportsBtn);
    }

    // Verify all 4 categories cards exist in prep mode
    expect(screen.getByText('سندات التلميذ')).toBeInTheDocument();
    expect(screen.getByText('سندات المستشار')).toBeInTheDocument();
    expect(screen.getByText('الإجراءات المطلوبة')).toBeInTheDocument();
    expect(screen.getByText('التوجيهات الإرشادية')).toBeInTheDocument();

    // Verify there are 4 "+ إضافة" buttons (one for each category)
    const addButtons = screen.getAllByRole('button', { name: /\+ إضافة/i });
    expect(addButtons.length).toBe(4);

    // 1. Click "+ إضافة" on Counselor Supports (second card)
    await user.click(addButtons[1]!);

    // Verify Counselor Supports Dialog opens with custom title
    await waitFor(() => {
      expect(screen.getByText('سندات المستشار المعتمدة')).toBeInTheDocument();
    });
    expect(
      screen.getByText('اختر الأدلة والمراجع المناسبة للمستشار من الدليل أو أضف سنداً جديداً'),
    ).toBeInTheDocument();

    // Verify catalog items loaded
    expect(screen.getByText('دليل المقابلة الإرشادية المقترح')).toBeInTheDocument();

    // Check the new item to select it
    await user.click(screen.getByText('دليل المقابلة الإرشادية المقترح'));

    // Test inline creation inside counselor dialog
    const showAddFormBtn = screen.getByRole('button', { name: 'إضافة سند جديد' });
    await user.click(showAddFormBtn);

    const nameInput = screen.getByPlaceholderText('مثال: شبكة تشخيص صعوبات الانتباه والتركيز');
    await user.type(nameInput, 'دليل تشخيصي مخصص جديد');

    const submitCreateBtn = screen.getByRole('button', { name: /حفظ وإضافة للمقابلة/i });
    await user.click(submitCreateBtn);

    await waitFor(() => {
      expect(apiFetchMock).toHaveBeenCalledWith(
        '/admin/support-counselors',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('دليل تشخيصي مخصص جديد'),
        }),
      );
    });

    // Confirm dialog
    const confirmBtn = screen.getByRole('button', { name: /تأكيد الإضافة للمقابلة/i });
    await user.click(confirmBtn);

    // Verify dialog closed
    await waitFor(() => {
      expect(screen.queryByText('سندات المستشار المعتمدة')).not.toBeInTheDocument();
    });

    // 2. Open Required Procedures dialog (third card)
    await user.click(addButtons[2]!);
    await waitFor(() => {
      expect(screen.getByText('الإجراءات المطلوبة المعتمدة')).toBeInTheDocument();
    });
    expect(screen.getByText('إجراء تنسيقي مع الفريق التربوي')).toBeInTheDocument();
    const cancelBtns = screen.getAllByRole('button', { name: /إلغاء/i });
    await user.click(cancelBtns[cancelBtns.length - 1]!);

    // 3. Open Direction Sheds dialog (fourth card)
    await user.click(addButtons[3]!);
    await waitFor(() => {
      expect(screen.getByText('التوجيهات الإرشادية المعتمدة')).toBeInTheDocument();
    });
    expect(screen.getByText('توجيه إرشادي نحو الاستقلالية')).toBeInTheDocument();
    const cancelBtns2 = screen.getAllByRole('button', { name: /إلغاء/i });
    await user.click(cancelBtns2[cancelBtns2.length - 1]!);
  }, 15000);
});
