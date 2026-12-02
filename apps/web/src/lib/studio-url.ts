/** Builds a Generic Document Studio URL for a Typst template and its API data source. */
export function studioUrl(
  template: string,
  source: string,
  title: string,
  back = '/documents',
  extra?: Record<string, string>,
): string {
  const params = new URLSearchParams({
    source,
    title,
    back,
    ...extra,
  });
  return `/documents/studio/${template}?${params.toString()}`;
}
