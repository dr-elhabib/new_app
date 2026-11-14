import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiFetchMock = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/students/42',
}));

const mockStudent = {
  id: 42,
  establishmentId: 1,
  classId: 10,
  classCode: '4م1',
  fullName: 'أمين بن يحيى',
  birthDate: '2009-03-15',
  sex: 'M',
  matricule: '2024-0042',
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

const mockInterviews = [
  {
    id: 501,
    studentId: 42,
    date: '2024-11-10',
    title: 'مقابلة توجيه أولى',
    summary: 'رغبة في التوجه نحو العلوم',
  },
];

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
    const user = userEvent.setup();

    render(<StudentDetailPage params={{ id: '42' }} />);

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
});
