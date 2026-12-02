import type { RichText } from '@oriachad/shared';
import { renderHook, act } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { documentDraftKey } from '@/lib/document-drafts';
import { editsReducer, INITIAL_EDITS_STATE, useDocumentEdits } from './useDocumentEdits';

const plain = (text: string): RichText => [{ kind: 'p', runs: [{ text }] }];

describe('editsReducer', () => {
  it('applies override, pushes history, and ignores no-op apply', () => {
    const s1 = editsReducer(INITIAL_EDITS_STATE, { type: 'apply', id: 'title.main', value: plain('أ') });
    expect(s1.edits.overrides['title.main']).toEqual(plain('أ'));
    expect(s1.past).toHaveLength(1);

    const s2 = editsReducer(s1, { type: 'apply', id: 'title.main', value: plain('أ') });
    expect(s2).toBe(s1);
  });

  it('supports restore, restoreAll, toggleSection, and undo/redo round trip', () => {
    let s = editsReducer(INITIAL_EDITS_STATE, { type: 'apply', id: 'a', value: plain('1') });
    s = editsReducer(s, { type: 'toggleSection', id: 'cover' });
    expect(s.edits.hidden).toEqual(['cover']);

    s = editsReducer(s, { type: 'restore', id: 'a' });
    expect(s.edits.overrides).toEqual({});
    expect(s.past).toHaveLength(3);

    s = editsReducer(s, { type: 'undo' });
    expect(s.edits.overrides['a']).toEqual(plain('1'));
    expect(s.future).toHaveLength(1);

    s = editsReducer(s, { type: 'redo' });
    expect(s.edits.overrides).toEqual({});

    s = editsReducer(s, { type: 'restoreAll' });
    expect(s.edits).toEqual({ overrides: {}, hidden: [] });
  });

  it('ignores no-op setFieldStyle when clicking the same alignment again', () => {
    const s1 = editsReducer(INITIAL_EDITS_STATE, {
      type: 'setFieldStyle',
      id: 'title.main',
      style: { align: 'center' },
    });
    expect(s1.past).toHaveLength(1);

    const s2 = editsReducer(s1, {
      type: 'setFieldStyle',
      id: 'title.main',
      style: { align: 'center' },
    });
    expect(s2).toBe(s1);
    expect(s2.past).toHaveLength(1);
  });
});

describe('useDocumentEdits', () => {
  it('resets edits when resetKey changes', () => {
    const { result, rerender } = renderHook(({ key }) => useDocumentEdits(key), {
      initialProps: { key: 'monthly:2026-11' },
    });

    act(() => {
      result.current.dispatch({ type: 'apply', id: 'title.main', value: plain('معدل') });
    });
    expect(result.current.state.edits.overrides['title.main']).toEqual(plain('معدل'));

    rerender({ key: 'monthly:2026-12' });
    expect(result.current.state).toEqual(INITIAL_EDITS_STATE);
  });

  describe('drafts', () => {
    afterEach(() => {
      window.localStorage.clear();
    });

    it("saves a draft under its user's key and never shows it to another user", () => {
      const { result, unmount } = renderHook(() => useDocumentEdits(documentDraftKey(7, 'doc')));
      act(() => {
        result.current.dispatch({ type: 'apply', id: 'title.main', value: plain('مسودة') });
      });
      unmount();

      expect(window.localStorage.getItem(documentDraftKey(7, 'doc'))).not.toBeNull();
      expect(Object.keys(window.localStorage).some((k) => k.startsWith('orichad:'))).toBe(false);

      const other = renderHook(() => useDocumentEdits(documentDraftKey(8, 'doc')));
      expect(other.result.current.state.edits.overrides).toEqual({});

      const same = renderHook(() => useDocumentEdits(documentDraftKey(7, 'doc')));
      expect(same.result.current.state.edits.overrides['title.main']).toEqual(plain('مسودة'));
    });

    it('keeps edits in memory only until the user is known, then keeps them under that user', () => {
      const { result, rerender } = renderHook(({ key }) => useDocumentEdits(key), {
        initialProps: { key: null as string | null },
      });
      act(() => {
        result.current.dispatch({ type: 'apply', id: 'title.main', value: plain('قبل الجلسة') });
      });
      expect(window.localStorage.length).toBe(0);

      rerender({ key: documentDraftKey(7, 'doc') });

      expect(result.current.state.edits.overrides['title.main']).toEqual(plain('قبل الجلسة'));
      expect(window.localStorage.getItem(documentDraftKey(7, 'doc'))).not.toBeNull();
    });
  });
});
