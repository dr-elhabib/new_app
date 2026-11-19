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
    level: '1AS',
    stream: null,
    levelId: 10,
    levelNameAr: 'السنة الأولى ثانوي',
    specialtyId: null,
    specialtyNameAr: null,
    headcount: 25,
    repeaters: 0,
    girls: 12,
    boys: 13,
  },
];

function baseInitial(overrides: Partial<StudentDetail> = {}): StudentDetail {
  return {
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
    ...overrides,
  };
}

describe('StudentFormDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders grouped sections, segmented sex, toggle cards, and save-and-new in create mode', () => {
    render(
      <StudentFormDialog open mode="create" classes={mockClasses} onOpenChange={vi.fn()} onSuccess={vi.fn()} />,
    );
    expect(screen.getByRole('heading', { name: 'إضافة تلميذ جديد' })).toBeInTheDocument();
    // Section headers rendered in one scroll (no notebook tabs)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'المعلومات المدنية' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'بيانات التمدرس' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'الجنس' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'ذكر' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('تلميذ معيد')).toBeInTheDocument();
    expect(screen.getByText('مسؤول القسم (دال)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ وإضافة آخر' })).toBeInTheDocument();
  });

  it('shows a live age pill as the birth date changes', async () => {
    const user = userEvent.setup();
    render(
      <StudentFormDialog open mode="create" classes={mockClasses} onOpenChange={vi.fn()} onSuccess={vi.fn()} />,
    );
    await user.type(screen.getByLabelText(/تاريخ الميلاد/), '2010-05-15');
    expect(screen.getByText(/سنة/)).toBeInTheDocument();
  });

  it('blocks submit and shows the existing error when اللقب is empty', async () => {
    const user = userEvent.setup();
    render(
      <StudentFormDialog open mode="create" classes={mockClasses} onOpenChange={vi.fn()} onSuccess={vi.fn()} />,
    );
    await user.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(apiFetch).not.toHaveBeenCalled();
    expect(screen.getByText('اللقب مطلوب')).toBeInTheDocument();
  });

  it('submits valid data via POST /students, including segmented schoolingSystem', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const onOpenChange = vi.fn();
    vi.mocked(apiFetch).mockResolvedValueOnce({ id: 1, fullName: 'بلخير سامي' });

    render(
      <StudentFormDialog open mode="create" classes={mockClasses} onOpenChange={onOpenChange} onSuccess={onSuccess} />,
    );

    await user.type(screen.getByLabelText(/^اللقب/), 'بلخير');
    await user.type(screen.getByLabelText(/^الاسم/), 'سامي');
    await user.type(screen.getByLabelText(/تاريخ الميلاد/), '2010-05-15');
    await user.selectOptions(screen.getByLabelText(/^القسم/), '10');
    await user.click(screen.getByRole('radio', { name: 'نصف داخلي' }));
    await user.click(screen.getByRole('button', { name: 'حفظ' }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/students',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"schoolingSystem":"HALF_BOARD"'),
        }),
      );
    });
    expect(onSuccess).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('prefills segmented sex and the معيد toggle from initialData in edit mode', () => {
    render(
      <StudentFormDialog
        open
        mode="edit"
        initialData={baseInitial({ sex: 'F', repeating: true, repeatCount: 1 })}
        classes={mockClasses}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />,
    );
    expect(screen.getByRole('radio', { name: 'أنثى' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('switch', { name: 'تلميذ معيد' })).toHaveAttribute('aria-checked', 'true');
  });

  it('hides حفظ وإضافة آخر in edit mode and PATCHes on save', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const onOpenChange = vi.fn();
    vi.mocked(apiFetch).mockResolvedValueOnce({ id: 99, fullName: 'علي أحمد' });

    render(
      <StudentFormDialog
        open
        mode="edit"
        initialData={baseInitial()}
        classes={mockClasses}
        onOpenChange={onOpenChange}
        onSuccess={onSuccess}
      />,
    );
    expect(screen.getByRole('heading', { name: 'تعديل بيانات التلميذ' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حفظ وإضافة آخر' })).not.toBeInTheDocument();

    const lnInput = screen.getByLabelText(/^اللقب/);
    expect(lnInput).toHaveValue('علي');
    await user.clear(lnInput);
    await user.type(lnInput, 'بلقاسم');
    await user.click(screen.getByRole('button', { name: 'حفظ' }));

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
  });
});
