import type { GenericTypstRenderRequest, InterviewsPage, InterviewView, RenderedDocumentView } from '@oriachad/shared';
import { apiFetch, apiFetchBlob } from '@/lib/api';

function pickPrintedInterview(iv: InterviewView) {
  return {
    number: iv.number,
    ...(iv.formattedNumber !== undefined ? { formattedNumber: iv.formattedNumber } : {}),
    kind: iv.kind,
    ...(iv.withParent !== undefined ? { withParent: iv.withParent } : {}),
    student: iv.student
      ? {
          fullName: iv.student.fullName,
          ...(iv.student.classCode !== undefined ? { classCode: iv.student.classCode } : {}),
        }
      : null,
    group: iv.group ? { nameAr: iv.group.nameAr } : null,
    conductedAt: iv.conductedAt ?? null,
    scheduledAt: iv.scheduledAt ?? null,
    diagnosisSnapshot: iv.diagnosisSnapshot ? { titleAr: iv.diagnosisSnapshot.titleAr } : null,
    status: iv.status,
    outcome: iv.outcome ?? null,
  };
}

/** Keeps only the columns `interviews-report.typ` prints (strips confidential/notes/logs/snapshot details). */
function stripUnprintedInterviewFields(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  const page = raw as Partial<InterviewsPage> & Record<string, unknown>;
  if (!Array.isArray(page.items)) return raw;
  const { items, ...rest } = page;
  return {
    ...rest,
    items: items.map(pickPrintedInterview),
  };
}

function isInterviewsEndpoint(endpoint: string): boolean {
  const path = endpoint.split('?')[0];
  return path === '/interviews';
}

function sanitizeStudioRequest(req: GenericTypstRenderRequest): GenericTypstRenderRequest {
  if (req.template !== 'interviews-report') return req;
  return {
    ...req,
    data: stripUnprintedInterviewFields(req.data) as Record<string, unknown>,
  };
}

export const typstStudioService = {
  async fetchSource(endpoint: string): Promise<unknown> {
    const normalized = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const res = await apiFetch<unknown>(normalized);
    return isInterviewsEndpoint(normalized) ? stripUnprintedInterviewFields(res) : res;
  },

  render(req: GenericTypstRenderRequest, signal?: AbortSignal): Promise<RenderedDocumentView> {
    return apiFetch<RenderedDocumentView>('/typst/render', {
      method: 'POST',
      body: JSON.stringify(sanitizeStudioRequest(req)),
      signal,
    });
  },

  pdf(req: GenericTypstRenderRequest): Promise<Blob> {
    return apiFetchBlob('/typst/pdf', {
      method: 'POST',
      body: JSON.stringify(sanitizeStudioRequest(req)),
    });
  },
};
