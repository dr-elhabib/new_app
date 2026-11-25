import type { AuditLogFilterInput, AuditLogListResponse } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** Admin audit log viewer service. */
export const adminAuditService = {
  list: (params: Partial<AuditLogFilterInput> = {}) => {
    const sp = new URLSearchParams();
    sp.set('page', String(params.page ?? 1));
    sp.set('pageSize', String(params.pageSize ?? 50));
    if (params.action?.trim()) sp.set('action', params.action.trim());
    if (params.targetType?.trim()) sp.set('targetType', params.targetType.trim());
    if (params.actorUserId) sp.set('actorUserId', String(params.actorUserId));
    if (params.q?.trim()) sp.set('q', params.q.trim());
    return apiFetch<AuditLogListResponse>(`/admin/audit-log?${sp.toString()}`);
  },
};
