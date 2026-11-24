import type { StoredNotification } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const notificationsService = {
  unreadCount: () => apiFetch<{ count: number }>('/notifications/unread-count'),

  list: (limit = 10) => apiFetch<StoredNotification[]>(`/notifications?limit=${limit}`),

  markRead: (id: number) => apiFetch<void>(`/notifications/${id}/read`, { method: 'POST' }),

  markAllRead: () => apiFetch<void>('/notifications/read-all', { method: 'POST' }),
};
