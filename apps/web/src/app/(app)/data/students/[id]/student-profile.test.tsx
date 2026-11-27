import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiFetchMock = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/data/students/42',
}));

const mockStudent = {
  id: 42,
  establishmentId: 1,
  classId: 10,
  classCode: '4م1',
  firstName: 'أمين',
  lastName: 'بن يحيى',
  fullName: 'أمين بن يحيى',
  birthDate: '2009-03-15',
  sex: 'M',
  repeating: false,
  status: 'ACTIVE',
  isOrphan: false,
  specialNeeds: 'لا توجد',
  healthNotes: 'بصحة جيدة',
  enrollments: [
    {
      id: 101,
      yearId: 1,
      yearName: '2024/2025',
      classCode: '4م1',
      repeating: false,
      status: 'ACTIVE',
      leftOn: null,
    },
  ],
};

// Shaped like the real `GET /interviews` response: `{ items: InterviewView[], total }`.
const mockInterviews = {
  total: 1,
  items: [
    {
      id: 501,
      number: 1,
      studentId: 42,
      scheduledAt: '2024-11-10T09:00:00.000Z',
      conductedAt: '2024-11-10T09:30:00.000Z',
      notes: 'رغبة في التوجه نحو العلوم',
      createdAt: '2024-11-10T08:00:00.000Z',
    },
  ],
};

describe('Student Profile Page (OdooSheet)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiFetchMock.mockImplementation((url: string) => {
      if (url.startsWith('/students/42')) return Promise.resolve(mockStudent);
      if (url.startsWith('/classes')) return Promise.resolve([{ id: 10, code: '4م1', level: 'M4' }]);
      if (url.startsWith('/interviews')) return Promise.resolve(mockInterviews);
      return Promise.resolve([]);
    });
  });

  it('renders ControlPanel breadcrumbs, OdooSheet with tabs and smart buttons', async () => {
    const { default: StudentDetailPage } = await import('./page');

    render(
      <StudentDetailPage
        params={{ id: '42' } as unknown as Promise<{ id: string }>}
      />,
    );

    // Wait for student heading to appear
    expect(
      await screen.findByRole('heading', { level: 1, name: 'أمين بن يحيى' }),
    ).toBeInTheDocument();

    // Verify OdooSheet is present
    expect(document.querySelector('[data-sheet]')).not.toBeNull();

    // Verify ControlPanel breadcrumbs
    expect(screen.getByRole('navigation', { name: 'مسار التنقل' })).toBeInTheDocument();

    // Verify notebook tabs exist and toggle content
    const generalTab = screen.getByRole('tab', { name: /المعلومات العامة/ });
    const academicTab = screen.getByRole('tab', { name: /المسار الدراسي/ });
    const guidanceTab = screen.getByRole('tab', { name: /المتابعة النفسية/ });

    expect(generalTab).toBeInTheDocument();
    expect(academicTab).toBeInTheDocument();
    expect(guidanceTab).toBeInTheDocument();

    // Verify Chatter timeline exists
    expect(document.querySelector('[data-chatter]')).not.toBeNull();
  });

  it('displays place of birth, schooling system, family and social tab, and opens edit dialog', async () => {
    const extendedStudent = {
      ...mockStudent,
      placeOfBirth: 'الوادي',
      schoolingSystem: 'HALF_BOARD',
      tutorName: 'يحيى بن يحيى',
      tutorPhone: '0661223344',
      isFatherOrphan: true,
      isNeedy: true,
      fatherProfession: 'متقاعد',
      enrollments: [
        {
          id: 101,
          schoolYearId: 1,
          yearName: '2024/2025',
          classId: 10,
          classCode: '4م1',
          repeating: false,
          schoolingSystem: 'HALF_BOARD',
          isClassLeader: true,
          enrolledOn: '2024-09-15',
          repeatCount: 0,
        },
      ],
    };

    apiFetchMock.mockImplementation((url: string) => {
      if (url.startsWith('/students/42')) return Promise.resolve(extendedStudent);
      if (url.startsWith('/classes')) return Promise.resolve([{ id: 10, code: '4م1', level: 'M4' }]);
      if (url.startsWith('/interviews')) return Promise.resolve(mockInterviews);
      return Promise.resolve([]);
    });

    const { default: StudentDetailPage } = await import('./page');
    render(<StudentDetailPage params={{ id: '42' } as unknown as Promise<{ id: string }>} />);

    // General tab displays placeOfBirth and schoolingSystem
    expect(await screen.findByText('الوادي')).toBeInTheDocument();
    expect(screen.getByText('نصف داخلي')).toBeInTheDocument();

    // Family tab exists
    const familyTab = screen.getByRole('tab', { name: /البيانات العائلية والاجتماعية/ });
    expect(familyTab).toBeInTheDocument();
    fireEvent.click(familyTab);

    expect(await screen.findByText('يحيى بن يحيى')).toBeInTheDocument();
    expect(screen.getByText('0661223344')).toBeInTheDocument();
    expect(screen.getByText('متقاعد')).toBeInTheDocument();
    expect(screen.getByText(/يتيم الأب/)).toBeInTheDocument();
    expect(screen.getByText(/فئة معوزة/)).toBeInTheDocument();

    // Clicking "تعديل البيانات" opens StudentFormDialog in edit mode
    const editBtn = screen.getByRole('button', { name: 'تعديل' });
    fireEvent.click(editBtn);

    expect(await screen.findByRole('heading', { name: 'تعديل بيانات التلميذ' })).toBeInTheDocument();
  });

  it('displays chronic disease status accurately in the guidance tab even when healthNotes is empty', async () => {
    const chronicStudent = {
      ...mockStudent,
      hasChronicDisease: true,
      healthNotes: null,
      specialNeeds: 'إعاقة حركية',
    };

    apiFetchMock.mockImplementation((url: string) => {
      if (url.startsWith('/students/42')) return Promise.resolve(chronicStudent);
      if (url.startsWith('/classes')) return Promise.resolve([{ id: 10, code: '4م1', level: 'M4' }]);
      if (url.startsWith('/interviews')) return Promise.resolve(mockInterviews);
      return Promise.resolve([]);
    });

    const { default: StudentDetailPage } = await import('./page');
    render(<StudentDetailPage params={{ id: '42' } as unknown as Promise<{ id: string }>} />);

    const guidanceTab = await screen.findByRole('tab', { name: /المتابعة النفسية والتربوية/ });
    fireEvent.click(guidanceTab);

    expect(await screen.findByText('يعاني من مرض مزمن')).toBeInTheDocument();
    expect(screen.queryByText('سليم — لا توجد أمراض مزمنة')).not.toBeInTheDocument();
    expect(screen.getByText('إعاقة حركية')).toBeInTheDocument();
  });
});
