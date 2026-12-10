import { type ApiErrorBody, ErrorCode, errorMessageAr } from '@oriachad/shared';
import { recordRequest } from './helpdesk/request-log';
import { getSelectedYearId } from './session';

/** Error thrown by the API client, already carrying an Arabic message. */
export class ApiClientError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly field?: string,
    readonly status?: number,
    readonly details?: unknown,
  ) {
    super(errorMessageAr(code));
    this.name = 'ApiClientError';
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD']);
let refreshing: Promise<boolean> | null = null;

/** One refresh at a time, shared by every request that hit an expired session. */
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch('/api/auth/refresh', {
    method: 'POST',
    credentials: 'include',
    headers: { 'x-oriachad': '1' },
  })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

function buildHeaders(init: RequestInit | undefined): Headers {
  const headers = new Headers(init?.headers);
  const method = (init?.method ?? 'GET').toUpperCase();
  if (!SAFE_METHODS.has(method)) headers.set('x-oriachad', '1');
  if (!(init?.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  const year = getSelectedYearId();
  if (year !== null && !headers.has('x-school-year')) headers.set('x-school-year', String(year));
  return headers;
}

async function toError(res: Response): Promise<ApiClientError> {
  let body: ApiErrorBody | null = null;
  try {
    body = (await res.json()) as ApiErrorBody;
  } catch {
    /* non-JSON error */
  }
  return new ApiClientError(
    body?.code ?? ErrorCode.UNKNOWN,
    body?.field,
    res.status,
    body?.details,
  );
}

async function requestRaw(path: string, init?: RequestInit): Promise<Response> {
  const startedAt = Date.now();
  const doFetch = () =>
    fetch(`/api${path}`, { ...init, headers: buildHeaders(init), credentials: 'include' });

  let res: Response;
  try {
    res = await doFetch();
  } catch (err) {
    void recordRequest(path, init, null, startedAt);
    throw err;
  }

  if (res.status === 401 && !path.startsWith('/auth/login')) {
    const err = await toError(res.clone());
    if (err.code === ErrorCode.SESSION_EXPIRED || err.code === ErrorCode.UNAUTHENTICATED) {
      if (await refreshSession()) {
        try {
          res = await doFetch();
        } catch (retryErr) {
          void recordRequest(path, init, null, startedAt);
          throw retryErr;
        }
      } else {
        void recordRequest(path, init, res.clone(), startedAt);
        if (typeof window !== 'undefined') {
          if (window.location.pathname === '/') {
            void fetch('/api/auth/logout', {
              method: 'POST',
              credentials: 'include',
              headers: { 'x-oriachad': '1' },
            }).catch(() => {});
            window.location.assign('/landing');
          } else {
            window.location.assign('/login?expired=1');
          }
        }
        throw err;
      }
    }
  }

  void recordRequest(path, init, res.clone(), startedAt);
  if (!res.ok) throw await toError(res);
  return res;
}

/**
 * Fetch wrapper for the API. Adds the CSRF header and the selected school year;
 * on an expired session it refreshes once and retries; if that fails it sends
 * the user to sign in with "انتهت الجلسة".
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await requestRaw(path, init);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Fetch wrapper for binary/blob responses (e.g. PDF downloads). */
export async function apiFetchBlob(path: string, init?: RequestInit): Promise<Blob> {
  const res = await requestRaw(path, init);
  return res.blob();
}
