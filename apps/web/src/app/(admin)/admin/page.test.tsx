import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogListResponse, MemberRow, SchoolYearAdminView } from '@oriachad/shared';
import { AccountStatus, SchoolType } from '@oriachad/shared';

const listMembersMock = vi.fn();
const listAuditMock = vi.fn();
const listSchoolYearsMock = vi.fn();

const sessionState: { currentYearId: number | null } = { currentYearId: 2 };

vi.mock('@/lib/session', () => ({
  useSession: () => ({
    session: {
      user: {
        id: 1,
        fullName: 'مدير النظام',
        role: 'ADMIN',
        schoolType: null,
        status: 'ACTIVE',
      },
      currentYearId: sessionState.currentYearId,
      subscription: null,
    },
    reload: vi.fn(),
  }),
}));

vi.mock('@/services/admin-members.service', () => ({
  adminMembersService: {
    list: (...args: unknown[]) => listMembersMock(...args),
  },
}));

vi.mock('@/services/admin-audit.service', () => ({
  adminAuditService: {
    list: (...args: unknown[]) => listAuditMock(...args),
  },
}));

vi.mock('@/services/admin-school-years.service', () => ({
  adminSchoolYearsService: {
    list: (...args: unknown[]) => listSchoolYearsMock(...args),
  },
}));

const { default: AdminDashboardPage } = await import('./page');

const pendingMember: MemberRow = {
  id: 10,
  fullName: 'سارة بن علي',
  email: 'sara@example.dz',
  phone: '0550000001',
  schoolType: SchoolType.MIDDLE,
  establishmentName: 'متوسطة الأمل',
  wilaya: '16',
  status: AccountStatus.PENDING,
  createdAt: '2026-11-27T10:00:00Z',
  attestationFileId: null,
  canEditPastYears: false,
};

const sampleAudit: AuditLogListResponse = {
  items: [
    {
      id: 101,
      actorUserId: 1,
      actorName: 'مدير النظام',
      actorEmail: 'admin@oriachad.dz',
      action: 'member.activated',
      targetType: 'user',
      targetId: '9',
      meta: null,
      at: '2026-11-27T12:00:00Z',
    },
  ],
  total: 1,
};

const sampleYears: SchoolYearAdminView[] = [
  {
    id: 2,
    label: '2026 - 2027',
    order: 2,
    startsOn: '2026-09-01',
    endsOn: '2027-07-15',
    published: true,
    terms: [],
    holidays: [],
  },
];

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    sessionState.currentYearId = 2;
    listMembersMock.mockReset();
    listAuditMock.mockReset();
    listSchoolYearsMock.mockReset();
  });

  it('displays pending members, active count, active school year, recent audit, and quick links', async () => {
    listMembersMock
      .mockResolvedValueOnce({ items: [pendingMember], total: 3 })
      .mockResolvedValueOnce({ items: [], total: 42 });
    listAuditMock.mockResolvedValueOnce(sampleAudit);
    listSchoolYearsMock.mockResolvedValueOnce(sampleYears);

    render(<AdminDashboardPage />);

    expect(await screen.findByText('سارة بن علي')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('2026 - 2027')).toBeInTheDocument();
    expect(screen.getByText('member.activated')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /مراجعة الطلبات/ })).toHaveAttribute('href', '/admin/members');
    expect(screen.getByRole('link', { name: /البطاقات المرجعية/ })).toHaveAttribute('href', '/admin/cards');
  });

  it('shows empty states when there are no pending members or audit entries', async () => {
    listMembersMock
      .mockResolvedValueOnce({ items: [], total: 0 })
      .mockResolvedValueOnce({ items: [], total: 0 });
    listAuditMock.mockResolvedValueOnce({ items: [], total: 0 });
    listSchoolYearsMock.mockResolvedValueOnce([]);

    render(<AdminDashboardPage />);

    expect(await screen.findByText('لا توجد طلبات انضمام معلقة')).toBeInTheDocument();
    expect(screen.getByText('لا توجد أحداث مسجلة بعد')).toBeInTheDocument();
  });

  it('degrades gracefully when one admin service fails without crashing the rest', async () => {
    listMembersMock
      .mockRejectedValueOnce(new Error('تعذر تحميل الطلبات'))
      .mockResolvedValueOnce({ items: [], total: 15 });
    listAuditMock.mockResolvedValueOnce(sampleAudit);
    listSchoolYearsMock.mockResolvedValueOnce(sampleYears);

    render(<AdminDashboardPage />);

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('2026 - 2027')).toBeInTheDocument();
  });

  it('does not re-fetch all dashboard endpoints when session.currentYearId resolves after mount', async () => {
    sessionState.currentYearId = null;
    listMembersMock
      .mockResolvedValue({ items: [pendingMember], total: 1 });
    listAuditMock.mockResolvedValue(sampleAudit);
    listSchoolYearsMock.mockResolvedValue(sampleYears);

    const { rerender } = render(<AdminDashboardPage />);
    expect(await screen.findByText('سارة بن علي')).toBeInTheDocument();
    expect(listMembersMock).toHaveBeenCalledTimes(2);

    sessionState.currentYearId = 2;
    rerender(<AdminDashboardPage />);

    expect(listMembersMock).toHaveBeenCalledTimes(2);
    expect(listAuditMock).toHaveBeenCalledTimes(1);
    expect(listSchoolYearsMock).toHaveBeenCalledTimes(1);
  });
});
