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
  usePathname: () => '/data/students/42',
}));

const mockStudent = {
  id: 42,
  establishmentId: 1,
  classId: 10,
  classCode: '4م1',
  fullName: 'أمين بن يحيى',
  birthDate: '2009-03-15',
  sex: 'M',
  repeating: false,
  status: 'ACTIVE',
  isOrphan: false,
  specialNeeds: 'إعاقة سمعية، صعوبة حركة',
  healthNotes: 'حساسية، ربو',
  enrollments: [],
};

// Shaped like the real `GET /interviews` response: `{ items: InterviewView[], total }`.
const mockInterviews = {
  total: 2,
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
    {
      id: 502,
      number: 2,
      studentId: 42,
      scheduledAt: '2024-11-12T09:00:00.000Z',
      conductedAt: null,
      notes: 'تحسن طفيف',
      createdAt: '2024-11-12T08:00:00.000Z',
    },
  ],
};

describe('Student Detail Inputs Integration (Odoo Primitives)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    apiFetchMock.mockImplementation((url: string) => {
      if (url.startsWith('/students/42')) return Promise.resolve(mockStudent);
      if (url.startsWith('/classes')) return Promise.resolve([{ id: 10, code: '4م1', level: 'M4' }]);
      if (url.startsWith('/interviews')) return Promise.resolve(mockInterviews);
      return Promise.resolve([]);
    });
  });

  it('renders OdooStatButton for interviews count in stats slot', async () => {
    const { default: StudentDetailPage } = await import('./page');
    render(
      <StudentDetailPage
        params={{ id: '42' } as unknown as Promise<{ id: string }>}
      />,
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'أمين بن يحيى' })).toBeInTheDocument();

    // Verify interview stat button displays 2
    const statBtn = screen.getByRole('link', { name: /2.*مقابلات إرشادية/ });
    expect(statBtn).toBeInTheDocument();
    expect(statBtn).toHaveAttribute('href', '/casework/interviews?studentId=42');
  });

  it('renders OdooImageUploader with localStorage persistence in profile header', async () => {
    localStorage.setItem('student_avatar_42', 'data:image/png;base64,mockAvatar');

    const { default: StudentDetailPage } = await import('./page');
    render(
      <StudentDetailPage
        params={{ id: '42' } as unknown as Promise<{ id: string }>}
      />,
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'أمين بن يحيى' })).toBeInTheDocument();

    // Verify avatar image is rendered from localStorage
    const avatarImg = screen.getByRole('img', { name: 'أمين بن يحيى' });
    expect(avatarImg).toBeInTheDocument();
    expect(avatarImg).toHaveAttribute('src', 'data:image/png;base64,mockAvatar');
  });

  it('renders OdooBooleanToggle and OdooMany2ManyTags in guidance tab and saves changes', async () => {
    const user = userEvent.setup();
    const { default: StudentDetailPage } = await import('./page');

    render(
      <StudentDetailPage
        params={{ id: '42' } as unknown as Promise<{ id: string }>}
      />,
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'أمين بن يحيى' })).toBeInTheDocument();

    // Click guidance tab
    const guidanceTab = screen.getByRole('tab', { name: /المتابعة النفسية/ });
    await user.click(guidanceTab);

    // Verify OdooBooleanToggle for orphan status
    const orphanSwitch = screen.getByRole('switch', { name: /وضعية اليتم/ });
    expect(orphanSwitch).toBeInTheDocument();
    expect(orphanSwitch).toHaveAttribute('aria-checked', 'false');

    // Toggle orphan status to true
    await user.click(orphanSwitch);
    expect(orphanSwitch).toHaveAttribute('aria-checked', 'true');

    // Verify OdooMany2ManyTags tags are rendered
    expect(screen.getByText('إعاقة سمعية')).toBeInTheDocument();
    expect(screen.getByText('صعوبة حركة')).toBeInTheDocument();
    expect(screen.getByText('حساسية')).toBeInTheDocument();
    expect(screen.getByText('ربو')).toBeInTheDocument();

    // Save changes
    const saveBtn = screen.getByRole('button', { name: 'حفظ بيانات المتابعة' });
    await user.click(saveBtn);

    expect(apiFetchMock).toHaveBeenCalledWith(
      '/students/42',
      expect.objectContaining({
        method: 'PATCH',
        body: expect.stringContaining('"isOrphan":true'),
      }),
    );
  });
});
