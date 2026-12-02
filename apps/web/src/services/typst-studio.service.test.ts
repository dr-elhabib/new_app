import type {
  InterviewsPage,
  RenderedDocumentView,
} from '@oriachad/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, apiFetchBlob } from '@/lib/api';
import { typstStudioService } from './typst-studio.service';

vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn(),
  apiFetchBlob: vi.fn(),
}));

const SAMPLE_INTERVIEWS_PAGE: InterviewsPage = {
  total: 12,
  counts: { all: 12, scheduled: 2, inProgress: 1, done: 8, cancelled: 1 },
  items: [
    {
      id: 42,
      adviserId: 7,
      schoolYearId: 1,
      number: 5,
      formattedNumber: '005/2026',
      kind: 'INDIVIDUAL',
      studentId: 101,
      groupId: null,
      withParent: true,
      scheduledAt: '2026-10-05T09:00:00Z',
      conductedAt: '2026-10-05T10:00:00Z',
      status: 'DONE',
      diagnosisSnapshot: {
        id: 3,
        version: 1,
        titleAr: 'صعوبات التعلم',
        categoryAr: 'تعلمي',
        supports: [],
        supportStudents: [],
        supportCounselors: [],
        requiredProcedures: [],
        directionSheds: [],
        items: [{ id: 1, titleAr: 'تشخيص فرعي', categoryAr: 'تصنيف سري' }],
      },
      tickedSupportKeys: ['s1'],
      selectedResourceIds: {
        supportStudentIds: [1],
        supportCounselorIds: [],
        requiredProcedureIds: [],
        directionShedIds: [],
      },
      notes: 'ملاحظات خاصة للمستشار',
      confidentialNotes: 'ملاحظات سرية للغاية لا تطبع',
      outcome: 'RESOLVED',
      nextStep: 'متابعة بعد شهر',
      activityLogs: [
        {
          id: 'log-1',
          text: 'تم إنشاء المقابلة',
          time: '09:00',
        },
      ],
      followUpId: null,
      clientSubmissionId: null,
      student: {
        id: 101,
        fullName: 'أحمد بن علي',
        normalizedName: 'احمد بن علي',
        classCode: '3م2',
      },
      group: null,
      createdAt: '2026-10-05T08:00:00Z',
      updatedAt: '2026-10-05T10:00:00Z',
    },
  ],
};

describe('typstStudioService', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('strips unprinted interview fields from /interviews source while keeping printed columns and counts', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(SAMPLE_INTERVIEWS_PAGE);

    const result = (await typstStudioService.fetchSource('/interviews?limit=100')) as Record<string, unknown>;

    expect(apiFetch).toHaveBeenCalledWith('/interviews?limit=100');
    expect(result.total).toBe(12);
    expect(result.counts).toEqual(SAMPLE_INTERVIEWS_PAGE.counts);
    const items = result.items as Array<Record<string, unknown>>;
    expect(items).toHaveLength(1);
    const item = items[0]!;
    expect(item).not.toHaveProperty('confidentialNotes');
    expect(item).not.toHaveProperty('notes');
    expect(item).not.toHaveProperty('activityLogs');
    expect(item).not.toHaveProperty('tickedSupportKeys');
    expect(item).not.toHaveProperty('selectedResourceIds');
    expect(item.diagnosisSnapshot).toEqual({ titleAr: 'صعوبات التعلم' });
    expect(item.student).toEqual({ fullName: 'أحمد بن علي', classCode: '3م2' });
    expect(item).toMatchObject({
      number: 5,
      formattedNumber: '005/2026',
      kind: 'INDIVIDUAL',
      withParent: true,
      scheduledAt: '2026-10-05T09:00:00Z',
      conductedAt: '2026-10-05T10:00:00Z',
      status: 'DONE',
      outcome: 'RESOLVED',
    });
  });

  it('also strips unprinted interview fields when rendering or exporting interviews-report', async () => {
    const view: RenderedDocumentView = { pages: [], pageSize: { w: 595, h: 842 }, fields: [], defaults: {} };
    vi.mocked(apiFetch).mockResolvedValueOnce(view);
    vi.mocked(apiFetchBlob).mockResolvedValueOnce(new Blob(['%PDF']));

    const dataPayload = Object.fromEntries(Object.entries(SAMPLE_INTERVIEWS_PAGE));

    await typstStudioService.render({
      template: 'interviews-report',
      data: dataPayload,
      edits: { overrides: {}, hidden: [] },
    });

    const renderInit = vi.mocked(apiFetch).mock.calls[0]![1] as RequestInit;
    const renderBody = JSON.parse(renderInit.body as string) as { data: { items: Array<Record<string, unknown>> } };
    expect(renderBody.data.items[0]).not.toHaveProperty('confidentialNotes');
    expect(renderBody.data.items[0]).not.toHaveProperty('notes');
    expect(renderBody.data.items[0]).not.toHaveProperty('activityLogs');
    expect(renderBody.data.items[0]!.diagnosisSnapshot).toEqual({ titleAr: 'صعوبات التعلم' });

    await typstStudioService.pdf({
      template: 'interviews-report',
      data: dataPayload,
      edits: { overrides: {}, hidden: [] },
    });
    const pdfInit = vi.mocked(apiFetchBlob).mock.calls[0]![1] as RequestInit;
    const pdfBody = JSON.parse(pdfInit.body as string) as { data: { items: Array<Record<string, unknown>> } };
    expect(pdfBody.data.items[0]).not.toHaveProperty('confidentialNotes');
  });

  it('passes non-interviews sources through unchanged', async () => {
    const week = { week: 2, dates: [], holidayDays: [], slots: [] };
    vi.mocked(apiFetch).mockResolvedValueOnce(week);

    const result = await typstStudioService.fetchSource('/program/week/2');
    expect(result).toEqual(week);
  });
});
