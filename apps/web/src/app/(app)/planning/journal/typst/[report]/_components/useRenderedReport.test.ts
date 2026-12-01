import { ErrorCode, type RenderedReportView, type ReportEdits } from '@oriachad/shared';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '@/lib/api';
import { typstReportService } from '@/services/typst-report.service';
import { useRenderedReport } from './useRenderedReport';

vi.mock('@/services/typst-report.service', () => ({
  typstReportService: {
    render: vi.fn(),
    pdf: vi.fn(),
  },
}));

const VIEW_1: RenderedReportView = {
  pages: ['<svg>p1</svg>'],
  pageSize: { w: 596, h: 842 },
  fields: [{ id: 'title.main', page: 1, x: 10, y: 10, w: 50, h: 14, rich: 'inline' }],
  defaults: { 'title.main': [{ kind: 'p', runs: [{ text: 'أ' }] }] },
};

const VIEW_2: RenderedReportView = {
  ...VIEW_1,
  pages: ['<svg>p2</svg>'],
};

const EMPTY: ReportEdits = { overrides: {}, hidden: [] };

describe('useRenderedReport', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('debounces updates, keeps last view while updating, and aborts superseded requests', async () => {
    vi.mocked(typstReportService.render).mockResolvedValueOnce(VIEW_1);

    const { result, rerender } = renderHook(
      ({ edits }: { edits: ReportEdits }) => useRenderedReport('monthly', '2026-11', edits),
      { initialProps: { edits: EMPTY } },
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('ready');
    expect(result.current.view).toEqual(VIEW_1);

    let resolveSecond!: (v: RenderedReportView) => void;
    let firstSignal: AbortSignal | undefined;
    vi.mocked(typstReportService.render).mockImplementationOnce((_k, _r, signal) => {
      firstSignal = signal;
      return new Promise((resolve) => {
        resolveSecond = resolve;
      });
    });

    rerender({ edits: { overrides: { a: [{ kind: 'p', runs: [{ text: '1' }] }] }, hidden: [] } });
    rerender({ edits: { overrides: { a: [{ kind: 'p', runs: [{ text: '2' }] }] }, hidden: [] } });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(typstReportService.render).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('updating');
    expect(result.current.view).toEqual(VIEW_1);

    vi.mocked(typstReportService.render).mockResolvedValueOnce(VIEW_2);
    rerender({ edits: { overrides: { a: [{ kind: 'p', runs: [{ text: '3' }] }] }, hidden: [] } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(firstSignal?.aborted).toBe(true);
    expect(result.current.view).toEqual(VIEW_2);
    expect(result.current.status).toBe('ready');
    resolveSecond(VIEW_1);
  });

  it('ignores CONFLICT and supports retry after error', async () => {
    vi.mocked(typstReportService.render).mockRejectedValueOnce(new ApiClientError(ErrorCode.CONFLICT));
    const { result } = renderHook(() => useRenderedReport('monthly', undefined, EMPTY));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('loading');

    vi.mocked(typstReportService.render).mockRejectedValueOnce(new Error('network'));
    act(() => {
      result.current.retry();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('error');

    vi.mocked(typstReportService.render).mockResolvedValueOnce(VIEW_1);
    act(() => {
      result.current.retry();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('ready');
    expect(result.current.view).toEqual(VIEW_1);
  });
});
