import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocumentEdits, RenderedDocumentView } from '@oriachad/shared';

export type RenderStatus = 'loading' | 'ready' | 'updating' | 'error';

const DEBOUNCE_MS = 350;

export function useRenderedDocument(
  documentKey: string,
  edits: DocumentEdits,
  renderFn: (edits: DocumentEdits, signal?: AbortSignal) => Promise<RenderedDocumentView>,
): {
  view: RenderedDocumentView | null;
  status: RenderStatus;
  retry(): void;
} {
  const [view, setView] = useState<RenderedDocumentView | null>(null);
  const [status, setStatus] = useState<RenderStatus>('loading');
  const [attempt, setAttempt] = useState(0);
  const viewRef = useRef<RenderedDocumentView | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const hasLoadedRef = useRef(false);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    hasLoadedRef.current = false;
    viewRef.current = null;
    setView(null);
    setStatus('loading');
  }, [documentKey]);

  useEffect(() => {
    const delay = hasLoadedRef.current ? DEBOUNCE_MS : 0;

    const timer = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus(viewRef.current ? 'updating' : 'loading');

      void renderFn(edits, controller.signal)
        .then((next) => {
          if (controller.signal.aborted) return;
          hasLoadedRef.current = true;
          viewRef.current = next;
          setView(next);
          setStatus('ready');
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;
          // Any other failure, CONFLICT (superseded on the server) included, left these edits
          // unrendered: say so, and let the user retry.
          setStatus('error');
        });
    }, delay);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
    // renderFn changes when the document's data does: the pages must follow it.
  }, [documentKey, edits, attempt, renderFn]);

  return { view, status, retry };
}
