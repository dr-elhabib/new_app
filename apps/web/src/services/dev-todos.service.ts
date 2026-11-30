import type {
  DevTodoCommentCreateRequest,
  DevTodoCreateRequest,
  DevTodoDetailView,
  DevTodoListQueryInput,
  DevTodoListResponse,
  DevTodoSpawnBugRequest,
  DevTodoStatusCreateRequest,
  DevTodoStatusUpdateRequest,
  DevTodoStatusView,
  DevTodoTransitionInput,
  DevTodoUpdateInput,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

const BASE_PATH = '/admin/dev-todos';

function buildListQueryString(query: Partial<DevTodoListQueryInput>): string {
  const sp = new URLSearchParams();
  if (query.status) sp.set('status', query.status);
  if (query.type) sp.set('type', query.type);
  if (query.priority) sp.set('priority', query.priority);
  if (query.search?.trim()) sp.set('search', query.search.trim());
  if (query.parentTodoId !== undefined) sp.set('parentTodoId', String(query.parentTodoId));
  if (query.limit !== undefined) sp.set('limit', String(query.limit));
  if (query.offset !== undefined) sp.set('offset', String(query.offset));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

/** Admin development cycle tracker API client. */
export const devTodosService = {
  list: async (query: Partial<DevTodoListQueryInput> = {}): Promise<DevTodoListResponse> => {
    const res = await apiFetch<DevTodoListResponse>(`${BASE_PATH}${buildListQueryString(query)}`);
    return {
      ...res,
      items: Array.isArray(res.items) ? res.items : [],
    };
  },

  getById: (id: number): Promise<DevTodoDetailView> =>
    apiFetch<DevTodoDetailView>(`${BASE_PATH}/${id}`),

  create: (input: DevTodoCreateRequest): Promise<DevTodoDetailView> =>
    apiFetch<DevTodoDetailView>(BASE_PATH, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  update: (id: number, input: DevTodoUpdateInput): Promise<DevTodoDetailView> =>
    apiFetch<DevTodoDetailView>(`${BASE_PATH}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  transition: (id: number, input: DevTodoTransitionInput): Promise<DevTodoDetailView> =>
    apiFetch<DevTodoDetailView>(`${BASE_PATH}/${id}/transition`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  spawnBug: (id: number, input: DevTodoSpawnBugRequest): Promise<DevTodoDetailView> =>
    apiFetch<DevTodoDetailView>(`${BASE_PATH}/${id}/bugs`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  remove: (id: number): Promise<void> =>
    apiFetch<void>(`${BASE_PATH}/${id}`, { method: 'DELETE' }),

  addComment: (id: number, input: DevTodoCommentCreateRequest): Promise<DevTodoDetailView> =>
    apiFetch<DevTodoDetailView>(`${BASE_PATH}/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  removeComment: (id: number, commentId: number): Promise<DevTodoDetailView> =>
    apiFetch<DevTodoDetailView>(`${BASE_PATH}/${id}/comments/${commentId}`, {
      method: 'DELETE',
    }),

  addAttachment: (id: number, file: File): Promise<DevTodoDetailView> => {
    const formData = new FormData();
    formData.append('file', file);
    return apiFetch<DevTodoDetailView>(`${BASE_PATH}/${id}/attachments`, {
      method: 'POST',
      body: formData,
    });
  },

  removeAttachment: (id: number, attachmentId: number): Promise<DevTodoDetailView> =>
    apiFetch<DevTodoDetailView>(`${BASE_PATH}/${id}/attachments/${attachmentId}`, {
      method: 'DELETE',
    }),

  attachmentDownloadUrl: (id: number, attachmentId: number, inline = false): string =>
    `/api${BASE_PATH}/${id}/attachments/${attachmentId}/download${inline ? '?inline=1' : ''}`,

  listStatuses: (): Promise<DevTodoStatusView[]> =>
    apiFetch<DevTodoStatusView[]>(`${BASE_PATH}/statuses`),

  createStatus: (input: DevTodoStatusCreateRequest): Promise<DevTodoStatusView> =>
    apiFetch<DevTodoStatusView>(`${BASE_PATH}/statuses`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateStatus: (id: number, input: DevTodoStatusUpdateRequest): Promise<DevTodoStatusView> =>
    apiFetch<DevTodoStatusView>(`${BASE_PATH}/statuses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteStatus: (id: number): Promise<void> =>
    apiFetch<void>(`${BASE_PATH}/statuses/${id}`, {
      method: 'DELETE',
    }),
};
