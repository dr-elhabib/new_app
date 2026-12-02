import type { GenericTypstRenderRequest, RenderedDocumentView } from '@oriachad/shared';
import { apiFetch, apiFetchBlob } from '@/lib/api';

export const typstStudioService = {
  fetchSource(endpoint: string): Promise<unknown> {
    const normalized = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return apiFetch<unknown>(normalized);
  },

  render(req: GenericTypstRenderRequest, signal?: AbortSignal): Promise<RenderedDocumentView> {
    return apiFetch<RenderedDocumentView>('/typst/render', {
      method: 'POST',
      body: JSON.stringify(req),
      signal,
    });
  },

  pdf(req: GenericTypstRenderRequest): Promise<Blob> {
    return apiFetchBlob('/typst/pdf', {
      method: 'POST',
      body: JSON.stringify(req),
    });
  },
};
