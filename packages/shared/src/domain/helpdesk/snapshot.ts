import {
  CaptureLevel,
  type HelpdeskRequestEntry,
  type HelpdeskSnapshot,
} from '../../schemas/helpdesk';

export const HELPDESK_LIMITS = {
  requests: 30,
  errors: 20,
  bodyBytes: 100_000,
  snapshotBytes: 5_000_000,
} as const;

const SECRET_KEY_RE = /password|token|secret|otp|cookie|authorization/i;
const REDACTED = '[redacted]';
const TRUNCATED = '[truncated]';
const encoder = new TextEncoder();

function byteLength(value: unknown): number {
  const json = JSON.stringify(value);
  return json === undefined ? 0 : encoder.encode(json).length;
}

/** Deep-clone a JSON-like value while redacting any object keys matching secret patterns. */
export function redactSecrets<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SECRET_KEY_RE.test(key) ? REDACTED : redactSecrets(val);
  }
  return out as T;
}

function redactSearchParams(rawPath: string): string {
  const qIndex = rawPath.indexOf('?');
  if (qIndex === -1) return rawPath;
  try {
    const parsed = new URL(rawPath, 'http://localhost');
    let changed = false;
    for (const key of ['q', 'search']) {
      if (parsed.searchParams.has(key)) {
        const count = parsed.searchParams.getAll(key).length;
        parsed.searchParams.delete(key);
        for (let i = 0; i < count; i++) {
          parsed.searchParams.append(key, REDACTED);
        }
        changed = true;
      }
    }
    return changed ? `${parsed.pathname}${parsed.search}${parsed.hash}` : rawPath;
  } catch {
    return rawPath;
  }
}

function stripBodies(entry: HelpdeskRequestEntry): HelpdeskRequestEntry {
  const copy: HelpdeskRequestEntry = { ...entry };
  delete copy.requestBody;
  delete copy.responseBody;
  return copy;
}

/** Apply capture-level privacy rules and always strip secrets + /auth/ bodies. */
export function applyCaptureLevel(
  snapshot: HelpdeskSnapshot,
  level: CaptureLevel,
): HelpdeskSnapshot {
  const isTechnical = level === CaptureLevel.TECHNICAL;

  const requests = snapshot.requests.map((entry) => {
    const path = isTechnical ? redactSearchParams(entry.path) : entry.path;
    if (isTechnical || entry.path.startsWith('/auth/')) {
      return { ...stripBodies(entry), path };
    }
    const next: HelpdeskRequestEntry = { ...entry, path };
    if (next.requestBody !== undefined) {
      next.requestBody = redactSecrets(next.requestBody);
    }
    if (next.responseBody !== undefined) {
      next.responseBody = redactSecrets(next.responseBody);
    }
    return next;
  });

  return {
    ...snapshot,
    captureLevel: level,
    context: {
      ...snapshot.context,
      url: isTechnical ? redactSearchParams(snapshot.context.url) : snapshot.context.url,
    },
    requests,
    errors: snapshot.errors.map((e) => ({ ...e })),
  };
}

/** Truncate oversized bodies and drop oldest requests (then oldest errors) until under byte cap. */
export function capSnapshotSize(
  snapshot: HelpdeskSnapshot,
  limits: typeof HELPDESK_LIMITS = HELPDESK_LIMITS,
): HelpdeskSnapshot {
  let truncated = snapshot.truncated;

  const requests = snapshot.requests.map((entry) => {
    const next: HelpdeskRequestEntry = { ...entry };
    if (next.requestBody !== undefined && byteLength(next.requestBody) > limits.bodyBytes) {
      next.requestBody = TRUNCATED;
      truncated = true;
    }
    if (next.responseBody !== undefined && byteLength(next.responseBody) > limits.bodyBytes) {
      next.responseBody = TRUNCATED;
      truncated = true;
    }
    return next;
  });

  const errors = snapshot.errors.map((e) => ({ ...e }));
  const result: HelpdeskSnapshot = {
    ...snapshot,
    requests,
    errors,
    truncated,
  };

  while (result.requests.length > 0 && byteLength(result) > limits.snapshotBytes) {
    result.requests.shift();
    result.truncated = true;
  }

  while (result.errors.length > 0 && byteLength(result) > limits.snapshotBytes) {
    result.errors.shift();
    result.truncated = true;
  }

  return result;
}

/** Extract indexed report metadata from a snapshot. */
export function extractReportFacts(snapshot: HelpdeskSnapshot): {
  route: string | null;
  helpScreenKey: string | null;
  errorCodes: string[];
} {
  const seen = new Set<string>();
  const errorCodes: string[] = [];
  for (let i = snapshot.requests.length - 1; i >= 0; i--) {
    const code = snapshot.requests[i]?.errorCode;
    if (code && !seen.has(code)) {
      seen.add(code);
      errorCodes.push(code);
      if (errorCodes.length >= 10) break;
    }
  }
  return {
    route: snapshot.context.route,
    helpScreenKey: snapshot.context.helpScreenKey,
    errorCodes,
  };
}
