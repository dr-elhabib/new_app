/** Studio drafts live in localStorage under this prefix, one entry per user and document. */
const DRAFT_PREFIX = 'oriachad:doc-draft:';
/** The pilot's misspelled prefix; its entries are only ever cleared. */
const LEGACY_DRAFT_PREFIX = 'orichad:doc-draft:';

/** The storage key of one user's draft of one document. */
export function documentDraftKey(userId: number, documentKey: string): string {
  return `${DRAFT_PREFIX}u${userId}:${documentKey}`;
}

/** Forgets every studio draft kept on this device (on sign-out). */
export function clearDocumentDrafts(): void {
  if (typeof window === 'undefined') return;
  try {
    const storage = window.localStorage;
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && (key.startsWith(DRAFT_PREFIX) || key.startsWith(LEGACY_DRAFT_PREFIX))) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    /* storage unavailable: nothing kept */
  }
}
