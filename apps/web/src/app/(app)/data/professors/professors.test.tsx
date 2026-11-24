import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfessorsPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
  usePathname: () => '/data/professors',
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
}));

describe('Professors Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls /professors/:id/assignments when saving class assignments', async () => {
    const user = userEvent.setup();
    mockApiFetch.mockImplementation(async (url: string) => {
      // Shaped like the real `GET /professors` response: `{ items: ProfessorRow[], total }`.
      if (url.startsWith('/professors?')) {
        return { total: 1, items: [
          {
            id: 10,
            fullName: 'أحمد بن علي',
            subjectCode: 'MATH',
            subjectNameAr: 'رياضيات',
            phone: null,
            email: null,
            isActive: true,
            isCoordinator: false,
            freeSlots: [],
            classCodes: ['1M1'],
          },
        ] };
      }
      if (url === '/classes') {
        return [
          { id: 101, code: '1M1', grade: 1 },
          { id: 102, code: '1M2', grade: 1 },
        ];
      }
      if (url === '/professors/10/assignments') {
        return {};
      }
      return {};
    });

    render(<ProfessorsPage />);

    await waitFor(() => {
      expect(screen.getByText('أحمد بن علي')).toBeInTheDocument();
    });

    // Open row actions menu and click assignment
    await user.click(screen.getByRole('button', { name: 'خيارات إضافية' }));
    const assignBtn = await screen.findByText('تعديل الإسناد');
    await user.click(assignBtn);

    expect(screen.getByText(/إسناد الأقسام للأستاذ/)).toBeInTheDocument();

    // Click save
    const saveBtn = screen.getByRole('button', { name: 'حفظ الإسناد' });
    await user.click(saveBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/professors/10/assignments',
        expect.objectContaining({
          method: 'PUT',
        }),
      );
    });
  });

  it('displays conflict error message when a class is already assigned to another professor', async () => {
    const user = userEvent.setup();
    mockApiFetch.mockImplementation(async (url: string) => {
      // Shaped like the real `GET /professors` response: `{ items: ProfessorRow[], total }`.
      if (url.startsWith('/professors?')) {
        return { total: 1, items: [
          {
            id: 10,
            fullName: 'أحمد بن علي',
            subjectCode: 'MATH',
            subjectNameAr: 'رياضيات',
            phone: null,
            email: null,
            isActive: true,
            isCoordinator: false,
            freeSlots: [],
            classCodes: [],
          },
        ] };
      }
      if (url === '/classes') {
        return [{ id: 101, code: '1M1', grade: 1 }];
      }
      if (url === '/professors/10/assignments') {
        const error = new Error('Conflict');
        Object.assign(error, { code: 'CONFLICT', details: { classId: 101 } });
        throw error;
      }
      return {};
    });

    render(<ProfessorsPage />);

    await waitFor(() => {
      expect(screen.getByText('أحمد بن علي')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'خيارات إضافية' }));
    const assignBtn = await screen.findByText('تعديل الإسناد');
    await user.click(assignBtn);

    const saveBtn = screen.getByRole('button', { name: 'حفظ الإسناد' });
    await user.click(saveBtn);

    await waitFor(() => {
      expect(
        screen.getByText('القسم 1M1 مسند بالفعل لأستاذ آخر في نفس المادة لهذا الموسم.'),
      ).toBeInTheDocument();
    });
  });
});
