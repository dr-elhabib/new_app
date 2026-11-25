import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GroupPage from './page';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '1' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockGroup = {
  id: 1,
  nameAr: 'فوج الدعم',
  source: 'LIST' as const,
  membersCount: 2,
  sessionsCount: 0,
  diagnosisId: null,
  members: [
    { studentId: 10, fullName: 'أمين بن يحيى', classCode: '2AS-LP1' },
    { studentId: 20, fullName: 'سارة مرابط', classCode: '2AS-SE1' },
  ],
  sessions: [],
};

describe('Group Detail Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === '/groups/1' && (!init?.method || init.method === 'GET')) {
        return mockGroup;
      }
      if (url === '/groups/1/members' && init?.method === 'PUT') {
        return {
          ...mockGroup,
          membersCount: 1,
          members: [mockGroup.members[1]!],
        };
      }
      return {};
    });
  });

  it('removes a student from the group via confirmation dialog', async () => {
    const user = userEvent.setup();
    render(<GroupPage />);

    expect(await screen.findByText('أمين بن يحيى')).toBeInTheDocument();
    expect(screen.getByText('سارة مرابط')).toBeInTheDocument();

    const removeButtons = screen.getAllByRole('button', { name: 'إخراج' });
    await user.click(removeButtons[0]!);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/إخراج التلميذ من الفوج/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'إخراج التلميذ' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/groups/1/members',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ studentIds: [20] }),
        }),
      );
    });

    await waitFor(() => {
      expect(screen.queryByText('أمين بن يحيى')).not.toBeInTheDocument();
    });
  });
});
