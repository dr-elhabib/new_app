import type {
  HelpdeskAdminChatListItemView,
  HelpdeskAdminReportListQueryInput,
  HelpdeskChatMessageView,
  HelpdeskChatView,
  HelpdeskMessageView,
  HelpdeskReportDetailView,
  HelpdeskReportListResponse,
  HelpdeskSnapshot,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

function buildReportQuery(q: Partial<HelpdeskAdminReportListQueryInput>): string {
  const params = new URLSearchParams();
  params.set('archived', q.archived ? '1' : '0');
  if (q.status) params.set('status', q.status);
  if (q.adviserId !== undefined) params.set('adviserId', String(q.adviserId));
  if (q.route) params.set('route', q.route);
  if (q.errorCode) params.set('errorCode', q.errorCode);
  if (q.appVersion) params.set('appVersion', q.appVersion);
  if (q.q) params.set('q', q.q);
  if (q.page !== undefined) params.set('page', String(q.page));
  if (q.pageSize !== undefined) params.set('pageSize', String(q.pageSize));
  return params.toString();
}

export const adminHelpdeskService = {
  listReports: (
    q: Partial<HelpdeskAdminReportListQueryInput>,
  ): Promise<HelpdeskReportListResponse> =>
    apiFetch<HelpdeskReportListResponse>(`/admin/helpdesk/reports?${buildReportQuery(q)}`),

  getReport: (id: number): Promise<HelpdeskReportDetailView> =>
    apiFetch<HelpdeskReportDetailView>(`/admin/helpdesk/reports/${id}`),

  messagesAfter: (id: number, after: number): Promise<HelpdeskMessageView[]> =>
    apiFetch<HelpdeskMessageView[]>(
      `/admin/helpdesk/reports/${id}/messages?after=${after}`,
    ),

  postMessage: (id: number, body: string, images: File[]): Promise<HelpdeskMessageView> => {
    const form = new FormData();
    form.append('body', body);
    for (const image of images) {
      form.append('images', image);
    }
    return apiFetch<HelpdeskMessageView>(`/admin/helpdesk/reports/${id}/messages`, {
      method: 'POST',
      body: form,
    });
  },

  solve: (id: number): Promise<HelpdeskReportDetailView> =>
    apiFetch<HelpdeskReportDetailView>(`/admin/helpdesk/reports/${id}/solve`, {
      method: 'POST',
    }),

  reopen: (id: number): Promise<HelpdeskReportDetailView> =>
    apiFetch<HelpdeskReportDetailView>(`/admin/helpdesk/reports/${id}/reopen`, {
      method: 'POST',
    }),

  setArchived: (id: number, archived: boolean): Promise<HelpdeskReportDetailView> =>
    apiFetch<HelpdeskReportDetailView>(
      `/admin/helpdesk/reports/${id}/${archived ? 'archive' : 'unarchive'}`,
      { method: 'POST' },
    ),

  createDevTodo: (id: number): Promise<HelpdeskReportDetailView> =>
    apiFetch<HelpdeskReportDetailView>(`/admin/helpdesk/reports/${id}/dev-todo`, {
      method: 'POST',
    }),

  fileUrl: (reportId: number, fileId: number): string =>
    `/api/admin/helpdesk/reports/${reportId}/files/${fileId}?inline=1`,

  fetchSnapshot: (reportId: number, fileId: number): Promise<HelpdeskSnapshot> =>
    apiFetch<HelpdeskSnapshot>(`/admin/helpdesk/reports/${reportId}/files/${fileId}`),

  listChats: (): Promise<HelpdeskAdminChatListItemView[]> =>
    apiFetch<HelpdeskAdminChatListItemView[]>('/admin/helpdesk/chats'),

  getChat: (adviserId: number): Promise<HelpdeskChatView> =>
    apiFetch<HelpdeskChatView>(`/admin/helpdesk/chats/${adviserId}`),

  chatMessagesAfter: (
    adviserId: number,
    after: number,
  ): Promise<HelpdeskChatMessageView[]> =>
    apiFetch<HelpdeskChatMessageView[]>(
      `/admin/helpdesk/chats/${adviserId}/messages?after=${after}`,
    ),

  postChatMessage: (
    adviserId: number,
    body: string,
  ): Promise<HelpdeskChatMessageView> =>
    apiFetch<HelpdeskChatMessageView>(`/admin/helpdesk/chats/${adviserId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
};
