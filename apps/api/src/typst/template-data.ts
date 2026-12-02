import type { PrintHeader } from '@oriachad/shared';

/** Keys whose values never reach the compiler, wherever they sit in the posted data. */
const NEVER_PRINTED_KEYS: ReadonlySet<string> = new Set(['confidentialNotes']);

/** The server-side identity every document header prints; the client cannot override it. */
export interface PrintIdentity {
  header: PrintHeader;
  adviserName?: string;
}

/** A copy of `value` without any {@link NEVER_PRINTED_KEYS} key, at any depth. */
export function withoutNeverPrinted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNeverPrinted);
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!NEVER_PRINTED_KEYS.has(key)) out[key] = withoutNeverPrinted(entry);
  }
  return out;
}

/**
 * The template data a studio post compiles with: an array response is wrapped as `items`,
 * confidential keys are dropped, and the header is the server's identity. Only
 * `documentTitle` may come from the client's header.
 */
export function templateData(raw: unknown, identity: PrintIdentity): Record<string, unknown> {
  const clean = withoutNeverPrinted(raw);
  const base: Record<string, unknown> = Array.isArray(clean) ? { items: clean } : isRecord(clean) ? clean : {};
  const clientHeader = isRecord(base.header) ? base.header : {};
  const clientTitle = typeof clientHeader.documentTitle === 'string' ? clientHeader.documentTitle : undefined;
  return {
    ...base,
    header: {
      ...identity.header,
      ...(clientTitle !== undefined ? { documentTitle: clientTitle } : {}),
      ...(identity.adviserName ? { adviserName: identity.adviserName } : {}),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
