import type { RenderReportRequest, RenderedDocumentView } from '@oriachad/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, apiFetchBlob } from '@/lib/api';
import { typstReportService } from './typst-report.service';

vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn(),
  apiFetchBlob: vi.fn(),
}));

describe('typstReportService', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('calls render endpoint with request body and signal', async () => {
    const mockView: RenderedDocumentView = {
      pages: ['<svg></svg>'],
      pageSize: { w: 596, h: 842 },
      fields: [{ id: 'title.main', page: 1, x: 10, y: 20, w: 100, h: 14, rich: 'inline' }],
      defaults: { 'title.main': [{ kind: 'p', runs: [{ text: 'تقرير' }] }] },
    };
    vi.mocked(apiFetch).mockResolvedValueOnce(mockView);

    const controller = new AbortController();
    const req: RenderReportRequest = { period: '2026-11', edits: { overrides: {}, hidden: [] } };
    const result = await typstReportService.render('monthly', req, controller.signal);

    expect(apiFetch).toHaveBeenCalledWith('/journal/official-reports/monthly/render', {
      method: 'POST',
      body: JSON.stringify(req),
      signal: controller.signal,
    });
    expect(result).toEqual(mockView);
  });

  it('calls pdf endpoint via apiFetchBlob', async () => {
    const blob = new Blob(['%PDF'], { type: 'application/pdf' });
    vi.mocked(apiFetchBlob).mockResolvedValueOnce(blob);

    const req: RenderReportRequest = { edits: { overrides: {}, hidden: [] } };
    const result = await typstReportService.pdf('term', req);

    expect(apiFetchBlob).toHaveBeenCalledWith('/journal/official-reports/term/pdf', {
      method: 'POST',
      body: JSON.stringify(req),
    });
    expect(result).toBe(blob);
  });
});
