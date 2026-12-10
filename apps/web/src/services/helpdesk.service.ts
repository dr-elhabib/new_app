import type {
  HelpdeskChatMessageCreateInput,
  HelpdeskChatMessageView,
  HelpdeskChatView,
  HelpdeskConfigView,
  HelpdeskMessageView,
  HelpdeskReportCreateInput,
  HelpdeskReportDetailView,
  HelpdeskReportListResponse,
  HelpdeskSnapshot,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const helpdeskService = {
  config: (): Promise<HelpdeskConfigView> =>
    apiFetch<HelpdeskConfigView>('/helpdesk/config'),

  createReport: (
    input: HelpdeskReportCreateInput,
    snapshot: HelpdeskSnapshot,
    screenshot: Blob | null,
  ): Promise<HelpdeskReportDetailView> => {
    const form = new FormData();
    form.append('subject', input.subject);
    form.append('description', input.description);
    form.append(
      'snapshot',
      new Blob([JSON.stringify(snapshot)], { type: 'application/json' }),
      'snapshot.json',
    );
    if (screenshot) {
      form.append('screenshot', screenshot, 'screenshot.jpg');
    }
    return apiFetch<HelpdeskReportDetailView>('/helpdesk/reports', {
      method: 'POST',
      body: form,
    });
  },

  listReports: (archived: boolean): Promise<HelpdeskReportListResponse> =>
    apiFetch<HelpdeskReportListResponse>(
      `/helpdesk/reports?archived=${archived ? '1' : '0'}`,
    ),

  getReport: (id: number): Promise<HelpdeskReportDetailView> =>
    apiFetch<HelpdeskReportDetailView>(`/helpdesk/reports/${id}`),

  messagesAfter: (id: number, after: number): Promise<HelpdeskMessageView[]> =>
    apiFetch<HelpdeskMessageView[]>(`/helpdesk/reports/${id}/messages?after=${after}`),

  postMessage: (id: number, body: string, images: File[]): Promise<HelpdeskMessageView> => {
    const form = new FormData();
    form.append('body', body);
    for (const image of images) {
      form.append('images', image);
    }
    return apiFetch<HelpdeskMessageView>(`/helpdesk/reports/${id}/messages`, {
      method: 'POST',
      body: form,
    });
  },

  fileUrl: (reportId: number, fileId: number): string =>
    `/api/helpdesk/reports/${reportId}/files/${fileId}?inline=1`,

  getChat: (): Promise<HelpdeskChatView> => apiFetch<HelpdeskChatView>('/helpdesk/chat'),

  chatMessagesAfter: (after: number): Promise<HelpdeskChatMessageView[]> =>
    apiFetch<HelpdeskChatMessageView[]>(`/helpdesk/chat/messages?after=${after}`),

  postChatMessage: (
    input: HelpdeskChatMessageCreateInput,
  ): Promise<HelpdeskChatMessageView> =>
    apiFetch<HelpdeskChatMessageView>('/helpdesk/chat/messages', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
