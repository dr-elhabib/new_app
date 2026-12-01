import type { OfficialReportKind, RenderReportRequest, RenderedReportView } from '@oriachad/shared';
import { apiFetch, apiFetchBlob } from '@/lib/api';

export const typstReportService = {
  render(
    kind: OfficialReportKind,
    req: RenderReportRequest,
    signal?: AbortSignal,
  ): Promise<RenderedReportView> {
    return apiFetch<RenderedReportView>(`/journal/official-reports/${kind}/render`, {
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
