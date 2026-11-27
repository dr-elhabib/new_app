import { NotificationKind, type StoredNotification } from '@oriachad/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDayAr, formatTimeAr } from '@/lib/dashboard-format';
import { notificationsService } from '@/services/notifications.service';
import { NotificationBell } from './NotificationBell';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('@/services/notifications.service', () => ({
  notificationsService: {
    unreadCount: vi.fn(),
    list: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  },
}));

const sampleNotifications: StoredNotification[] = [
  {
    id: 1,
    kind: NotificationKind.CARD_UPDATE_AVAILABLE,
    payload: { referenceCardId: 5, version: 2 },
    readAt: null,
    createdAt: '2026-11-20T09:30:00.000Z',
  },
  {
    id: 2,
    kind: NotificationKind.FOLLOW_UP_INACTIVE,
    payload: { followUpId: 42, titleAr: 'متابعة التلميذ' },
    readAt: null,
    createdAt: '2026-11-19T14:15:00.000Z',
  },
];

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(notificationsService.unreadCount).mockResolvedValue({ count: 2 });
    vi.mocked(notificationsService.list).mockResolvedValue(sampleNotifications);
    vi.mocked(notificationsService.markRead).mockResolvedValue(undefined);
    vi.mocked(notificationsService.markAllRead).mockResolvedValue(undefined);
  });

  it('renders CARD_UPDATE_AVAILABLE in Arabic inside a semantic button with date and time', async () => {
    const user = userEvent.setup();
    render(<NotificationBell />);

    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'الإشعارات' }));

    const itemButton = await screen.findByRole('button', {
      name: /يتوفر تحديث جديد لبطاقة تقنية/,
    });
    expect(itemButton).toBeInTheDocument();

    const expectedDay = formatDayAr('2026-11-20');
    const expectedTime = formatTimeAr('2026-11-20T09:30:00.000Z');
    expect(itemButton.textContent).toContain(expectedDay);
    if (expectedTime) {
      expect(itemButton.textContent).toContain(expectedTime);
    }
  });

  it('marks unread notification read and navigates on click', async () => {
    const user = userEvent.setup();
    render(<NotificationBell />);

    await user.click(screen.getByRole('button', { name: 'الإشعارات' }));
    const followUpButton = await screen.findByRole('button', {
      name: /متابعة متوقفة منذ 30 يومًا: متابعة التلميذ/,
    });

    await user.click(followUpButton);

    await waitFor(() => {
      expect(notificationsService.markRead).toHaveBeenCalledWith(2);
      expect(pushMock).toHaveBeenCalledWith('/casework/follow-ups/42');
    });
  });

  it('renders an explicit Arabic error message when loading notifications fails', async () => {
    vi.mocked(notificationsService.list).mockRejectedValueOnce(new Error('تعذر تحميل الإشعارات'));
    const user = userEvent.setup();
    render(<NotificationBell />);

    await user.click(screen.getByRole('button', { name: 'الإشعارات' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('تعذر تحميل الإشعارات');
  });

  it('keeps unreadCount unchanged and shows error when markRead fails', async () => {
    vi.mocked(notificationsService.markRead).mockRejectedValueOnce(new Error('فشل التحديث'));
    const user = userEvent.setup();
    render(<NotificationBell />);

    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'الإشعارات' }));
    const itemButton = await screen.findByRole('button', {
      name: /يتوفر تحديث جديد لبطاقة تقنية/,
    });
    await user.click(itemButton);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('فشل التحديث');
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('marks all notifications read and clears unread badge', async () => {
    const user = userEvent.setup();
    render(<NotificationBell />);

    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'الإشعارات' }));
    await user.click(await screen.findByRole('button', { name: /تحديد الكل كمقروء/ }));

    await waitFor(() => {
      expect(notificationsService.markAllRead).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('2')).not.toBeInTheDocument();
    });
  });
});
