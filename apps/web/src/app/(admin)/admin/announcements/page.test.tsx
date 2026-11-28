import type { AdminAnnouncementView } from '@oriachad/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { announcementsService } from '@/services/announcements.service';
import AdminAnnouncementsPage from './page';

vi.mock('@/services/announcements.service', () => ({
  announcementsService: {
    adminList: vi.fn(),
    adminCreate: vi.fn(),
    adminUpdate: vi.fn(),
    adminDelete: vi.fn(),
  },
}));

const sampleItem: AdminAnnouncementView = {
  id: 1,
  titleAr: 'إطلاق النسخة 2.4',
  bodyMd: 'تفاصيل التحديث',
  kind: 'VERSION',
  versionTag: 'v2.4.0',
  imageUrl: null,
  ctaLabel: null,
  ctaHref: null,
  targetPlan: 'ALL',
  priority: 5,
  isActive: true,
  startsAt: null,
  endsAt: null,
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-11-28T00:00:00.000Z',
  readCount: 12,
};

describe('AdminAnnouncementsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders announcements list with read count and kind badge', async () => {
    vi.mocked(announcementsService.adminList).mockResolvedValue([sampleItem]);
    render(<AdminAnnouncementsPage />);

    expect(await screen.findByText('إطلاق النسخة 2.4')).toBeInTheDocument();
    expect(screen.getAllByText('12').length).toBeGreaterThan(0);
    expect(screen.getByText('تحديث')).toBeInTheDocument();
  });

  it('opens create modal and submits new announcement', async () => {
    vi.mocked(announcementsService.adminList).mockResolvedValue([]);
    vi.mocked(announcementsService.adminCreate).mockResolvedValue(sampleItem);

    render(<AdminAnnouncementsPage />);
    await waitFor(() => expect(announcementsService.adminList).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /إعلان جديد/ }));

    fireEvent.change(screen.getByLabelText('العنوان *'), { target: { value: 'ميزة جديدة' } });
    fireEvent.change(screen.getByLabelText(/المحتوى/), { target: { value: 'شرح الميزة' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));

    await waitFor(() =>
      expect(announcementsService.adminCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          titleAr: 'ميزة جديدة',
          bodyMd: 'شرح الميزة',
        }),
      ),
    );
  });

  it('confirms and deletes an announcement', async () => {
    const user = userEvent.setup();
    vi.mocked(announcementsService.adminList).mockResolvedValue([sampleItem]);
    vi.mocked(announcementsService.adminDelete).mockResolvedValue(undefined);

    render(<AdminAnnouncementsPage />);
    await screen.findByText('إطلاق النسخة 2.4');

    await user.click(screen.getByRole('button', { name: 'خيارات إضافية' }));
    await user.click(await screen.findByText('حذف'));
    await user.click(await screen.findByRole('button', { name: 'حذف' }));

    await waitFor(() => expect(announcementsService.adminDelete).toHaveBeenCalledWith(1));
  });
});
