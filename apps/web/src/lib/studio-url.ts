const DEFAULT_BACK = '/documents';

/**
 * API paths a studio link may load its data from: every source the app's studio links use.
 * A prefix ending in `/` admits sub-paths only; any other admits itself and its sub-paths.
 */
const STUDIO_SOURCE_PREFIXES = [
  '/analyses/past-schooling',
  '/analyses/term-analysis',
  '/analyses/cards',
  '/analyses/educational-organization',
  '/program/year',
  '/program/week/',
  '/cards',
  '/journal/reports/',
  '/interviews',
  '/follow-ups',
  '/groups',
  '/orientation/pre',
  '/orientation/progressive',
  '/statistics/',
  '/tasks/',
] as const;

/** Builds a Generic Document Studio URL for a Typst template and its API data source. */
export function studioUrl(
  template: string,
  source: string,
  title: string,
  back = DEFAULT_BACK,
  extra?: Readonly<Record<string, string>>,
): string {
  // `extra` comes first so it can never replace the source, title or way back.
  const params = new URLSearchParams({ ...extra, source, title, back });
  return `/documents/studio/${template}?${params.toString()}`;
}

/** The studio's way back: an internal path of this app, or the documents center. */
export function safeBackHref(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return DEFAULT_BACK;
  try {
    const base = 'http://app.invalid';
    return new URL(raw, base).origin === base ? raw : DEFAULT_BACK;
  } catch {
    return DEFAULT_BACK;
  }
}

/** True when `raw` is a `/`-relative API path the studio is allowed to load data from. */
export function isAllowedStudioSource(raw: string): boolean {
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return false;
  let url: URL;
  try {
    const base = 'http://api.invalid';
    url = new URL(raw, base);
    if (url.origin !== base) return false;
  } catch {
    return false;
  }
  // The path as sent must already be normal: no `..`, `%2e%2e` or other rewriting.
  const rawPath = raw.split(/[?#]/, 1)[0];
  if (rawPath !== url.pathname) return false;
  return STUDIO_SOURCE_PREFIXES.some((prefix) =>
    prefix.endsWith('/')
      ? url.pathname.startsWith(prefix) && url.pathname.length > prefix.length
      : url.pathname === prefix || url.pathname.startsWith(`${prefix}/`),
  );
}
