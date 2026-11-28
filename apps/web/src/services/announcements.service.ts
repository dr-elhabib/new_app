import { apiFetch } from '@/lib/api';
import type {
  AdminAnnouncementView,
  AnnouncementCreateRequest,
  AnnouncementUpdateRequest,
  AnnouncementView,
} from '@oriachad/shared';

export const announcementsService = {
  async listUnread(): Promise<AnnouncementView[]> {
    try {
      const res = await apiFetch<AnnouncementView[]>('/announcements/unread');
      return Array.isArray(res) ? res : [];
    } catch {
      // Degrade gracefully so announcement fetch failures never block AppShell.
      return [];
    }
  },

  markRead: (id: number): Promise<void> =>
    apiFetch<void>(`/announcements/${id}/read`, { method: 'POST' }),

  async adminList(): Promise<AdminAnnouncementView[]> {
    const res = await apiFetch<AdminAnnouncementView[]>('/admin/announcements');
    return Array.isArray(res) ? res : [];
  },

  adminCreate: (input: AnnouncementCreateRequest): Promise<AdminAnnouncementView> =>
    apiFetch<AdminAnnouncementView>('/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  adminUpdate: (id: number, input: AnnouncementUpdateRequest): Promise<AdminAnnouncementView> =>
    apiFetch<AdminAnnouncementView>(`/admin/announcements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  adminDelete: (id: number): Promise<void> =>
    apiFetch<void>(`/admin/announcements/${id}`, { method: 'DELETE' }),
};
