import { afterEach, describe, expect, it } from 'vitest';
import { clearDocumentDrafts, documentDraftKey } from './document-drafts';

describe('document drafts', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('keys a draft by user and document under the oriachad prefix', () => {
    expect(documentDraftKey(7, 'monthly:2026-11')).toBe('oriachad:doc-draft:u7:monthly:2026-11');
    expect(documentDraftKey(8, 'monthly:2026-11')).not.toBe(documentDraftKey(7, 'monthly:2026-11'));
  });

  it('clears every studio draft on this device and nothing else', () => {
    window.localStorage.setItem(documentDraftKey(7, 'a'), '{}');
    window.localStorage.setItem(documentDraftKey(8, 'b'), '{}');
    window.localStorage.setItem('orichad:doc-draft:legacy', '{}');
    window.localStorage.setItem('oa_other', 'keep');

    clearDocumentDrafts();

    expect(window.localStorage.length).toBe(1);
    expect(window.localStorage.getItem('oa_other')).toBe('keep');
  });
});
