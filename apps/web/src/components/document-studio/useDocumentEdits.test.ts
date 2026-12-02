import type { RichText } from '@oriachad/shared';
import { renderHook, act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
});
