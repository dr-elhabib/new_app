import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ErrorCode,
  type OfficialReportKind,
  type RenderReportRequest,
  type RenderedReportView,
  type ReportEdits,
  type RichText,
} from '@oriachad/shared';
import { ApiClientError } from '@/lib/api';
import { typstReportService } from '@/services/typst-report.service';

export type RenderStatus = 'loading' | 'ready' | 'updating' | 'error';

const DEBOUNCE_MS = 400;

function withDraft(edits: ReportEdits, draft?: { id: string; value: RichText }): ReportEdits {
  if (!draft) return edits;
  return {
    ...edits,
    overrides: { ...edits.overrides, [draft.id]: draft.value },
  };
}

export function useRenderedReport(
  kind: OfficialReportKind,
  period: string | undefined,
  edits: ReportEdits,
  draft?: { id: string; value: RichText },
): {
  view: RenderedReportView | null;
  status: RenderStatus;
  retry(): void;
} {
  const [view, setView] = useState<RenderedReportView | null>(null);
  const [status, setStatus] = useState<RenderStatus>('loading');
  const [attempt, setAttempt] = useState(0);
  const viewRef = useRef<RenderedReportView | null>(null);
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
  }, [kind, period]);

  useEffect(() => {
    const delay = hasLoadedRef.current ? DEBOUNCE_MS : 0;
    const req: RenderReportRequest = {
      ...(period ? { period } : {}),
      edits: withDraft(edits, draft),
    };

    const timer = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus(viewRef.current ? 'updating' : 'loading');

      void typstReportService
        .render(kind, req, controller.signal)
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
          if (err instanceof ApiClientError && err.code === ErrorCode.CONFLICT) return;
          setStatus('error');
        });
    }, delay);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [kind, period, edits, draft, attempt]);

  return { view, status, retry };
}
