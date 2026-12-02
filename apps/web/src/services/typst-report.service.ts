import type { OfficialReportKind, RenderReportRequest, RenderedDocumentView } from '@oriachad/shared';
import { apiFetch, apiFetchBlob } from '@/lib/api';

export const typstReportService = {
  render(
    kind: OfficialReportKind,
    req: RenderReportRequest,
    signal?: AbortSignal,
  ): Promise<RenderedDocumentView> {
    return apiFetch<RenderedDocumentView>(`/journal/official-reports/${kind}/render`, {
      method: 'POST',
      body: JSON.stringify(req),
      signal,
    });
  },

  pdf(kind: OfficialReportKind, req: RenderReportRequest): Promise<Blob> {
    return apiFetchBlob(`/journal/official-reports/${kind}/pdf`, {
      method: 'POST',
      body: JSON.stringify(req),
    });
  },
};
