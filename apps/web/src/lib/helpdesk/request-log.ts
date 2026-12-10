import {
  CaptureLevel,
  HELPDESK_LIMITS,
  type HelpdeskRequestEntry,
} from '@oriachad/shared';

let captureLevel: CaptureLevel = CaptureLevel.FULL;
const buffer: HelpdeskRequestEntry[] = [];

export function setCaptureLevel(level: CaptureLevel): void {
  captureLevel = level;
}

export function getCaptureLevel(): CaptureLevel {
  return captureLevel;
}

export function getRequestLog(): HelpdeskRequestEntry[] {
  return buffer.map((entry) => ({ ...entry }));
}

export function clearRequestLog(): void {
  buffer.length = 0;
}

function pushEntry(entry: HelpdeskRequestEntry): void {
  buffer.push(entry);
  if (buffer.length > HELPDESK_LIMITS.requests) {
    buffer.shift();
  }
}

function parseRequestBody(init: RequestInit | undefined): unknown {
  if (!init || typeof init.body !== 'string') return undefined;
  try {
    return JSON.parse(init.body) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Records one API call. Pass the live response: it is cloned here, synchronously and only
 * for JSON bodies, before the first await — so the caller can still read the original and
 * file downloads are never duplicated in memory.
 */
export async function recordRequest(
  path: string,
  init: RequestInit | undefined,
  res: Response | null,
  startedAt: number,
): Promise<void> {
  try {
    if (path.startsWith('/helpdesk')) return;

    const durationMs = Math.max(0, Date.now() - startedAt);
    const method = (init?.method ?? 'GET').toUpperCase();
    const status = res ? res.status : null;
    const requestId = res ? res.headers.get('x-request-id') : null;

    let responseBody: unknown = undefined;
    let errorCode: string | null = null;

    if (res) {
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        try {
          const cloned = res.clone();
          const parsed = (await cloned.json()) as unknown;
          if (!res.ok && parsed && typeof parsed === 'object' && 'code' in parsed) {
            const c = (parsed as { code?: unknown }).code;
            if (typeof c === 'string') errorCode = c;
          }
          if (captureLevel === CaptureLevel.FULL && !path.startsWith('/auth/')) {
            responseBody = parsed;
          }
        } catch {
          /* ignore body read failures */
        }
      }
    }

    const entry: HelpdeskRequestEntry = {
      at: new Date(startedAt).toISOString(),
      method,
      path,
      status,
      durationMs,
      errorCode,
      requestId,
    };

    if (captureLevel === CaptureLevel.FULL && !path.startsWith('/auth/')) {
      const reqBody = parseRequestBody(init);
      if (reqBody !== undefined) entry.requestBody = reqBody;
      if (responseBody !== undefined) entry.responseBody = responseBody;
    }

    pushEntry(entry);
  } catch {
    /* recorder must never throw */
  }
}
