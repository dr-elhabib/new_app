import type { StoredNotification } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const notificationsService = {
  unreadCount: () => apiFetch<{ count: number }>('/notifications/unread-count'),

  list: async (limit = 10): Promise<StoredNotification[]> => {
    const res = await apiFetch<StoredNotification[]>(`/notifications?limit=${limit}`);
    return Array.isArray(res) ? res : [];
  },

  markRead: (id: number) => apiFetch<void>(`/notifications/${id}/read`, { method: 'POST' }),

  markAllRead: () => apiFetch<void>('/notifications/read-all', { method: 'POST' }),
};
