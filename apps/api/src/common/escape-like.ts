/** Escapes LIKE/ILIKE wildcards (`%`, `_`) and the escape char so user text matches literally. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
