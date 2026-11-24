import { apiFetch } from '@/lib/api';

/** Query parameters for a lookup; `undefined` and `null` values are omitted. */
export type LookupParams = Record<string, string | number | boolean | undefined | null>;

/** List endpoints answer either a bare array or an envelope. */
type LookupResponse<T> = T[] | { items?: T[]; data?: T[]; results?: T[] } | null | undefined;

/**
 * Generic, endpoint-driven lookups for search widgets (e.g. `SearchSelection`).
 * Domain screens should prefer their own service; this exists so a reusable widget can search
 * any list endpoint without importing the transport itself.
 */
export const lookupService = {
  /** GET `endpoint` with `params`, normalizing every response shape to an array. */
  search: async <T>(endpoint: string, params: LookupParams = {}): Promise<T[]> => {
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) sp.set(key, String(value));
    }
    const qs = sp.toString();
    const res = await apiFetch<LookupResponse<T>>(`${endpoint}${qs ? `?${qs}` : ''}`);
    if (Array.isArray(res)) return res;
    return res?.items || res?.data || res?.results || [];
  },
};
