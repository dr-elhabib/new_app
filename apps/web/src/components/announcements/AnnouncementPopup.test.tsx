import type { AnnouncementView } from '@oriachad/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { announcementsService } from '@/services/announcements.service';
import { AnnouncementPopup } from './AnnouncementPopup';

vi.mock('@/services/announcements.service', () => ({
  announcementsService: {
    listUnread: vi.fn(),
    markRead: vi.fn(),
  },
}));

const firstAnnouncement: AnnouncementView = {
  id: 10,
  titleAr: 'إطلاق النسخة 2.4',
  bodyMd: 'تحسينات في الأداء وإصلاح أخطاء',
  kind: 'VERSION',
  versionTag: 'v2.4.0',
  imageUrl: null,
  ctaLabel: 'عرض التفاصيل',
  ctaHref: '/casework/interviews',
  targetPlan: 'ALL',
  priority: 10,
  isActive: true,
  startsAt: null,
  endsAt: null,
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-11-28T00:00:00.000Z',
};

const secondAnnouncement: AnnouncementView = {
  ...firstAnnouncement,
  id: 11,
  titleAr: 'عرض الاشتراك السنوي',
  bodyMd: 'خصم خاص للمستشارين',
  kind: 'AD',
  versionTag: null,
  ctaLabel: null,
  ctaHref: null,
};

describe('AnnouncementPopup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when there are no unread announcements', async () => {
    vi.mocked(announcementsService.listUnread).mockResolvedValue([]);
    render(<AnnouncementPopup />);
    await waitFor(() => expect(announcementsService.listUnread).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('displays unread announcements sequentially and marks read on "قرأت هذا"', async () => {
    vi.mocked(announcementsService.listUnread).mockResolvedValue([
      firstAnnouncement,
      secondAnnouncement,
    ]);
    vi.mocked(announcementsService.markRead).mockResolvedValue(undefined);

    render(<AnnouncementPopup />);

    expect(
      await screen.findByRole('heading', { level: 3, name: 'إطلاق النسخة 2.4' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByText('v2.4.0')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /قرأت هذا/ }));

    await waitFor(() => expect(announcementsService.markRead).toHaveBeenCalledWith(10));
    expect(
      await screen.findByRole('heading', { level: 3, name: 'عرض الاشتراك السنوي' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /قرأت هذا/ }));

    await waitFor(() => expect(announcementsService.markRead).toHaveBeenCalledWith(11));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('marks announcement as read when clicking the CTA link', async () => {
    vi.mocked(announcementsService.listUnread).mockResolvedValue([firstAnnouncement]);
    vi.mocked(announcementsService.markRead).mockResolvedValue(undefined);

    render(<AnnouncementPopup />);
    const ctaLink = await screen.findByRole('link', { name: 'عرض التفاصيل' });
    fireEvent.click(ctaLink);

    await waitFor(() => expect(announcementsService.markRead).toHaveBeenCalledWith(10));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('hides for current session without marking read when closed via X', async () => {
    vi.mocked(announcementsService.listUnread).mockResolvedValue([firstAnnouncement]);

    render(<AnnouncementPopup />);
    await screen.findByRole('heading', { level: 3, name: 'إطلاق النسخة 2.4' });

    const closeBtn = screen.getByRole('button', { name: /close|إغلاق/i });
    fireEvent.click(closeBtn);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(announcementsService.markRead).not.toHaveBeenCalled();
  });
});
