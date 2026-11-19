import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClassRow, StudentDetail } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { StudentFormDialog } from './StudentFormDialog';

vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn(),
  ApiClientError: class ApiClientError extends Error {
    constructor(readonly code: string, readonly field?: string) {
      super('API Error');
    }
  },
}));

const mockClasses: ClassRow[] = [
  {
    id: 10,
    code: '1AS1',
    levelId: 10,
    section: 1,
    schoolYearId: 1,
    archivedAt: null,
    levelName: 'السنة الأولى ثانوي',
  },
  {
    id: 20,
    code: '2AS1',
    levelId: 11,
    section: 1,
    schoolYearId: 1,
    archivedAt: null,
    levelName: 'السنة الثانية ثانوي',
  },
];

describe('StudentFormDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders all core fields in create mode', () => {
    render(
      <StudentFormDialog
        open={true}
        onOpenChange={vi.fn()}
        mode="create"
        classes={mockClasses}
        onSuccess={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: 'إضافة تلميذ جديد' })).toBeInTheDocument();
    expect(screen.getByLabelText(/^اللقب/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^الاسم/)).toBeInTheDocument();
    expect(screen.getByLabelText(/تاريخ الميلاد/)).toBeInTheDocument();
    expect(screen.getByLabelText(/مكان الازدياد/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^القسم/)).toBeInTheDocument();
    expect(screen.getByLabelText(/نظام التمدرس/)).toBeInTheDocument();
  });

  it('validates required fields before submitting in create mode', async () => {
    const user = userEvent.setup();
    render(
      <StudentFormDialog
        open={true}
        onOpenChange={vi.fn()}
        mode="create"
        classes={mockClasses}
        onSuccess={vi.fn()}
      />,
    );

    const submitBtn = screen.getByRole('button', { name: 'حفظ' });
    await user.click(submitBtn);

    expect(apiFetch).not.toHaveBeenCalled();
    expect(screen.getByText('اللقب مطلوب')).toBeInTheDocument();
  });

  it('submits valid data via POST /students in create mode', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const onOpenChange = vi.fn();
    vi.mocked(apiFetch).mockResolvedValueOnce({ id: 1, fullName: 'بلخير سامي' });

    render(
      <StudentFormDialog
        open={true}
        onOpenChange={onOpenChange}
        mode="create"
        classes={mockClasses}
        onSuccess={onSuccess}
      />,
    );

    await user.type(screen.getByLabelText(/^اللقب/), 'بلخير');
    await user.type(screen.getByLabelText(/^الاسم/), 'سامي');
    await user.type(screen.getByLabelText(/تاريخ الميلاد/), '2010-05-15');
    await user.type(screen.getByLabelText(/مكان الازدياد/), 'الوادي');
    await user.selectOptions(screen.getByLabelText(/^القسم/), '10');
    await user.selectOptions(screen.getByLabelText(/نظام التمدرس/), 'HALF_BOARD');

    const submitBtn = screen.getByRole('button', { name: 'حفظ' });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/students',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"fullName":"بلخير سامي"'),
        }),
      );
    });

    expect(onSuccess).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('populates initialData and submits via PATCH /students/:id in edit mode', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const onOpenChange = vi.fn();
    vi.mocked(apiFetch).mockResolvedValueOnce({ id: 99, fullName: 'علي أحمد' });

    const initialData: StudentDetail = {
      id: 99,
      firstName: 'أحمد',
      lastName: 'علي',
      fullName: 'علي أحمد',
      birthDate: '2009-02-20',
      sex: 'M',
      classId: 10,
      classCode: '1AS1',
      repeating: false,
      status: 'ACTIVE',
      placeOfBirth: 'الجزائر',
      schoolingSystem: 'EXTERNAL',
      isFatherOrphan: false,
      isMotherOrphan: false,
      isNeedy: false,
      isOrphan: false,
      fatherProfession: 'معلم',
      motherProfession: null,
      tutorName: 'علي بن علي',
      tutorPhone: '0555112233',
      tutorEmail: null,
      hasChronicDisease: false,
      specialNeeds: null,
      healthNotes: null,
      leftOn: null,
      enrollments: [],
    };

    render(
      <StudentFormDialog
        open={true}
        onOpenChange={onOpenChange}
        mode="edit"
        initialData={initialData}
        classes={mockClasses}
        onSuccess={onSuccess}
      />,
    );

    expect(screen.getByRole('heading', { name: 'تعديل بيانات التلميذ' })).toBeInTheDocument();
    const lnInput = screen.getByLabelText(/^اللقب/);
    expect(lnInput).toHaveValue('علي');

    await user.clear(lnInput);
    await user.type(lnInput, 'بلقاسم');

    const submitBtn = screen.getByRole('button', { name: 'حفظ' });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/students/99',
        expect.objectContaining({
          method: 'PATCH',
          body: expect.stringContaining('"lastName":"بلقاسم"'),
        }),
      );
    });

    expect(onSuccess).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
