import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfessorFormDialog } from './ProfessorFormDialog';

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockClasses = [
  {
    id: 1,
    establishmentId: 1,
    schoolYearId: 1,
    code: '2AS-SE1',
    level: '2AS',
    stream: 'SE',
    levelId: 11,
    levelNameAr: 'ثانية ثانوي',
    streamId: 1,
    streamNameAr: 'علوم تجريبية',
    specialtyId: null,
    specialtyNameAr: null,
    pendingSpecialty: null,
    headcount: 30,
    boys: 15,
    girls: 15,
    repeaters: 0,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
];

describe('ProfessorFormDialog', () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url.startsWith('/subjects')) {
        return [
          { code: 'MATH', nameAr: 'الرياضيات', schoolTypes: ['SECONDARY'] },
          { code: 'PHY', nameAr: 'العلوم الفيزيائية والتكنولوجيا', schoolTypes: ['SECONDARY'] },
        ];
      }
      return { ok: true, id: 10 };
    });
  });

  it('renders tabs, identity header, subject selector, and class assignment pills in create mode', async () => {
    render(
      <ProfessorFormDialog
        open
        onOpenChange={() => {}}
        onSuccess={() => {}}
        classesList={mockClasses}
        yearLabel="2026/2027"
      />,
    );

    expect(screen.getByText('إضافة أستاذ جديد')).toBeInTheDocument();
    expect(screen.getByText('المعلومات الأساسية والتدريس')).toBeInTheDocument();
    expect(screen.getByText('معلومات الاتصال')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ الأستاذ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ وإضافة آخر' })).toBeInTheDocument();
  });

  it('submits valid data via POST /professors', async () => {
    const onSuccess = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <ProfessorFormDialog
        open
        onOpenChange={onOpenChange}
        onSuccess={onSuccess}
        classesList={mockClasses}
        yearLabel="2026/2027"
      />,
    );

    const nameInput = screen.getByLabelText(/الاسم واللقب/);
    await userEvent.type(nameInput, 'أحمد مراد');

    // Open class assignment search selection dropdown and pick a class
    const classSelector = screen.getByText('ابحث واختر الأقسام التربوية المسندة للأستاذ…');
    await userEvent.click(classSelector);
    const classOption = await screen.findByText('ثانية ثانوي علوم تجريبية 1');
    await userEvent.click(classOption);

    const submitBtn = screen.getByRole('button', { name: 'حفظ الأستاذ' });
    await userEvent.click(submitBtn);

    expect(mockApiFetch).toHaveBeenCalledWith(
      '/professors',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('أحمد مراد'),
      }),
    );
    expect(onSuccess).toHaveBeenCalled();
  });

  it('prefills fields and updates via PATCH in edit mode', async () => {
    const onSuccess = vi.fn();

    const existingProf = {
      id: 5,
      fullName: 'بلقاسم سمير',
      subjectCode: 'MATH',
      subjectNameAr: 'الرياضيات',
      phone: '0661122334',
      email: 'prof@school.dz',
      isActive: true,
      isCoordinator: true,
      freeSlots: [],
      classCodes: ['2AS-SE1'],
    };

    render(
      <ProfessorFormDialog
        open
        onOpenChange={() => {}}
        mode="edit"
        initialData={existingProf}
        classesList={mockClasses}
        onSuccess={onSuccess}
        yearLabel="2026/2027"
      />,
    );

    expect(screen.getByText('تعديل بيانات الأستاذ')).toBeInTheDocument();
    expect(screen.getByDisplayValue('بلقاسم سمير')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ التعديلات' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حفظ وإضافة آخر' })).not.toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: 'حفظ التعديلات' });
    await userEvent.click(submitBtn);

    expect(mockApiFetch).toHaveBeenCalledWith(
      '/professors/5',
      expect.objectContaining({
        method: 'PATCH',
      }),
    );
  });
});
