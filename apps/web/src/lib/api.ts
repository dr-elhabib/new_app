import { type ApiErrorBody, errorMessageAr, ErrorCode } from '@oriachad/shared';

/** Error thrown by the API client, already carrying an Arabic message. */
export class ApiClientError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly field?: string,
    readonly status?: number,
  ) {
    super(errorMessageAr(code));
    this.name = 'ApiClientError';
  }
}

/**
 * Thin fetch wrapper. On a non-2xx response it reads the {@link ApiErrorBody}
 * and raises an {@link ApiClientError} whose message is the Arabic text for the
 * code — so screens show consistent wording without duplicating it.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
    credentials: 'include',
  });

  if (!res.ok) {
    let body: ApiErrorBody | null = null;
    try {
      body = (await res.json()) as ApiErrorBody;
    } catch {
      /* non-JSON error */
    }
    throw new ApiClientError(body?.code ?? ErrorCode.UNKNOWN, body?.field, res.status);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
