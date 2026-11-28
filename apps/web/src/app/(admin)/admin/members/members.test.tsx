import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountStatus, type MemberDetailView, type MemberRow, SchoolType, UserRole } from '@oriachad/shared';
import AdminMembersPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/admin/members',
  useSearchParams: () => new URLSearchParams(''),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockMemberRow: MemberRow = {
  id: 42,
  fullName: 'أحمد بن علي',
  email: 'ahmed@test.dz',
  phone: '0555123456',
  schoolType: SchoolType.SECONDARY,
  establishmentName: 'ثانوية الأمير عبد القادر',
  wilaya: 'الجزائر',
  status: AccountStatus.PENDING,
  createdAt: '2026-10-01T10:00:00.000Z',
  attestationFileId: 99,
  canEditPastYears: false,
};

const mockMemberDetail: MemberDetailView = {
  ...mockMemberRow,
  role: UserRole.ADVISER,
  emailVerifiedAt: '2026-10-01T10:05:00.000Z',
  rejectionReason: null,
  updatedAt: '2026-10-02T12:00:00.000Z',
  establishment: {
    id: 7,
    name: 'ثانوية الأمير عبد القادر',
    wilaya: 'الجزائر',
    commune: 'باب الوادي',
    ministryCode: 'MIN-1601',
    schoolType: SchoolType.SECONDARY,
  },
  subscription: {
    id: 12,
    plan: 'TRIAL',
    startsOn: '2026-10-01',
    endsOn: '2026-11-01',
  },
};

describe('AdminMembersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/establishments/wilayas') return ['الجزائر', 'وهران'];
      if (url.startsWith('/admin/members?')) return { items: [mockMemberRow], total: 1 };
      if (url === '/admin/members/42') return mockMemberDetail;
      if (url === '/admin/members/activate') return { activated: 1 };
      return {};
    });
  });

  it('defaults to ALL filter and opens MemberDetailModal with full details on row click', async () => {
    const user = userEvent.setup();
    render(<AdminMembersPage />);

    const nameCell = await screen.findByText('أحمد بن علي');
    expect(mockApiFetch).toHaveBeenCalledWith(
      '/admin/members?page=1&pageSize=25&sortBy=createdAt&sortOrder=desc',
    );
    expect(screen.getByRole('button', { name: 'الكل' })).toBeInTheDocument();

    await user.click(nameCell);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/admin/members/42');
    });

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('موثّق')).toBeInTheDocument();
    expect(screen.getByText('الجزائر — باب الوادي')).toBeInTheDocument();
    expect(screen.getByText('MIN-1601')).toBeInTheDocument();
    expect(screen.getByText('تجريبي')).toBeInTheDocument();
    expect(screen.getByText('01/11/2026')).toBeInTheDocument();
  });
});
