import { ErrorCode, type DocumentEdits, type RenderedDocumentView } from '@oriachad/shared';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '@/lib/api';
import { useRenderedDocument } from './useRenderedDocument';

const EDITS: DocumentEdits = { overrides: {}, hidden: [] };

const viewOf = (marker: string): RenderedDocumentView => ({
  pages: [`<svg id="${marker}"></svg>`],
  pageSize: { w: 595, h: 842 },
  fields: [],
  defaults: {},
});

type RenderFn = (edits: DocumentEdits, signal?: AbortSignal) => Promise<RenderedDocumentView>;

describe('useRenderedDocument', () => {
  it('renders again when the render function (its data) changes under the same key', async () => {
    const renderA = vi.fn<RenderFn>().mockResolvedValue(viewOf('A'));
    const renderB = vi.fn<RenderFn>().mockResolvedValue(viewOf('B'));
    const { result, rerender } = renderHook(({ fn }) => useRenderedDocument('doc', EDITS, fn), {
      initialProps: { fn: renderA },
    });
    await waitFor(() => expect(result.current.view).toEqual(viewOf('A')));

    rerender({ fn: renderB });

    await waitFor(() => expect(result.current.view).toEqual(viewOf('B')));
    expect(renderB).toHaveBeenCalledTimes(1);
  });

  it('reports a failed re-render as an error and keeps the last pages', async () => {
    const ok = vi.fn<RenderFn>().mockResolvedValue(viewOf('A'));
    const failing = vi.fn<RenderFn>().mockRejectedValue(new Error('boom'));
    const { result, rerender } = renderHook(({ fn }) => useRenderedDocument('doc', EDITS, fn), {
      initialProps: { fn: ok },
    });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    rerender({ fn: failing });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.view).toEqual(viewOf('A'));
  });

  it('does not stay updating when the server answers CONFLICT', async () => {
    const ok = vi.fn<RenderFn>().mockResolvedValue(viewOf('A'));
    const conflict = vi.fn<RenderFn>().mockRejectedValue(new ApiClientError(ErrorCode.CONFLICT, undefined, 409));
    const { result, rerender } = renderHook(({ fn }) => useRenderedDocument('doc', EDITS, fn), {
      initialProps: { fn: ok },
    });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    rerender({ fn: conflict });

    await waitFor(() => expect(conflict).toHaveBeenCalled());
    await waitFor(() => expect(result.current.status).not.toBe('updating'));
    expect(result.current.status).toBe('error');
  });

  it('does not stay loading when the first render answers CONFLICT', async () => {
    const conflict = vi.fn<RenderFn>().mockRejectedValue(new ApiClientError(ErrorCode.CONFLICT, undefined, 409));
    const { result } = renderHook(() => useRenderedDocument('doc', EDITS, conflict));

    await waitFor(() => expect(result.current.status).toBe('error'));
  });
});
