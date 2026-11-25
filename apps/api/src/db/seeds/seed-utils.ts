export function chunk<T>(items: readonly T[], size = 100): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size) as T[]);
  }
  return chunks;
}

/**
 * Deduplicate items by a normalized string key, keeping the first occurrence
 * and returning a map from every original `id` to its canonical `id`.
 */
export function dedupByKey<T extends { id: number }>(
  items: readonly T[],
  keyFn: (item: T) => string,
): { items: T[]; idMap: Map<number, number> } {
  const seen = new Map<string, number>();
  const idMap = new Map<number, number>();
  const result: T[] = [];

  for (const item of items) {
    const key = keyFn(item).trim();
    const existingId = seen.get(key);
    if (existingId !== undefined) {
      idMap.set(item.id, existingId);
    } else {
      seen.set(key, item.id);
      idMap.set(item.id, item.id);
      result.push(item);
    }
  }

  return { items: result, idMap };
}
