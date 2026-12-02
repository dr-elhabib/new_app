import { TaskStatus } from '@oriachad/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  WEEK_STUDIO_EXTRA,
  cardDetail,
  followUpRow,
  followUpsPage,
  interview,
  interviewsPage,
  journalDaily,
  journalEntry,
  programItem,
  studioInput,
  taskView,
  weekSlot,
  weekView,
} from '../../test/support/studio-fixtures';
import { expectNotPrinted, expectPrinted, renderPdfText } from '../../test/support/typst-pdf-text';
import { TypstRenderer } from './typst-renderer';

/** The Arabic label of every task status, as the old print pages printed it. */
const TASK_STATUS_AR: Record<TaskStatus, string> = {
  PLANNED: 'مخططة',
  IN_PROGRESS: 'قيد الإنجاز',
  PAUSED: 'متوقفة مؤقتًا',
  DONE: 'منجزة',
  CANCELLED: 'ملغاة',
  NOT_COMPLETED: 'غير منجزة',
};

describe('generic document templates print their data', () => {
  let renderer: TypstRenderer;

  beforeAll(() => {
    renderer = new TypstRenderer();
  });

  afterAll(async () => {
    await renderer.onModuleDestroy();
  });

  describe('card-detail', () => {
    it('prints objectives, human tools, the category name, the planned period and official texts', async () => {
      const text = await renderPdfText(renderer, 'card-detail.typ', studioInput(cardDetail()));

      expectPrinted(text, 'توعية التلاميذ بالشعب');
      expectPrinted(text, 'سمير بوزيد');
      expectPrinted(text, 'التوجيه المدرسي');
      expectNotPrinted(text, 'GUIDANCE');
      expectPrinted(text, 'الفترة المبرمجة');
      expectPrinted(text, 'من 2026-10-04 إلى 2026-10-29');
      expectPrinted(text, 'المنشور الإطاري (15/2019)');
    });

    it('falls back to the category code when the card has no category lookup', async () => {
      const text = await renderPdfText(
        renderer,
        'card-detail.typ',
        studioInput(cardDetail({ categoryLookup: null, category: 'INFO' })),
      );

      expectPrinted(text, 'INFO');
    });
  });

  describe('task-report', () => {
    it.each(Object.values(TaskStatus))('prints the %s status label', async (status) => {
      const text = await renderPdfText(renderer, 'task-report.typ', studioInput(taskView({ status })));

      expectPrinted(text, `${TASK_STATUS_AR[status]} (1/2)`);
    });

    it('prints the Algiers day of the start and done timestamps', async () => {
      const text = await renderPdfText(
        renderer,
        'task-report.typ',
        studioInput(taskView({ status: TaskStatus.DONE, startedAt: '2026-11-01T07:30:00.000Z', doneAt: '2026-11-09T23:15:00.000Z' })),
      );

      expectPrinted(text, '2026-11-01');
      expectPrinted(text, '2026-11-10');
      expectNotPrinted(text, '2026-11-09T23:15:00.000Z');
    });
  });

  describe('program-year', () => {
    const statuses: TaskStatus[] = [
      TaskStatus.PLANNED,
      TaskStatus.IN_PROGRESS,
      TaskStatus.IN_PROGRESS,
      TaskStatus.PAUSED,
      TaskStatus.DONE,
      TaskStatus.DONE,
      TaskStatus.DONE,
      TaskStatus.CANCELLED,
      TaskStatus.NOT_COMPLETED,
    ];
    const items = statuses.map((status, i) =>
      programItem({ id: i + 1, titleAr: `نشاط رقم ${i + 1}`, status, progress: { done: 0, total: 0 } }),
    );

    it('prints the label of every task status', async () => {
      const text = await renderPdfText(renderer, 'program-year.typ', studioInput(items));

      for (const label of Object.values(TASK_STATUS_AR)) {
        expectPrinted(text, label);
      }
    });

    it('summary counts every status, so the counts add up to the total', async () => {
      const text = await renderPdfText(renderer, 'program-year.typ', studioInput(items));

      // Total 9, then one count per status: PLANNED 1, IN_PROGRESS 2, PAUSED 1, DONE 3,
      // CANCELLED 1, NOT_COMPLETED 1.
      expect(text.numbersBetween('البرنامج السنوي لنشاطات مستشار التوجيه', 'المهام والأنشطة المبرمجة')).toEqual([
        1, 1, 1, 1, 2, 3, 9,
      ]);
    });
  });

  describe('program-week', () => {
    it('prints the period times the studio passes, not hard-coded ones', async () => {
      const text = await renderPdfText(
        renderer,
        'program-week.typ',
        studioInput(weekView({ slots: [weekSlot({ period: 5 })] }), WEEK_STUDIO_EXTRA),
      );

      expectPrinted(text, '08:00–09:00');
      expectPrinted(text, '13:00–14:00');
      expectPrinted(text, '16:00–17:00');
      expectNotPrinted(text, '13:30');
    });

    it('title carries the week number and its date range', async () => {
      const text = await renderPdfText(renderer, 'program-week.typ', studioInput(weekView(), WEEK_STUDIO_EXTRA));

      expectPrinted(text, 'البرنامج الأسبوعي — الأسبوع 3 من 2026-10-04 إلى 2026-10-08');
    });
  });

  describe('interviews-report', () => {
    const page = interviewsPage({
      items: [
        interview({ id: 1, number: 1, formattedNumber: '01/2026', outcome: 'RESOLVED' }),
        interview({
          id: 2,
          number: 2,
          formattedNumber: '02/2026',
          outcome: 'CONTINUE',
          diagnosisSnapshot: {
            id: 4,
            version: 1,
            titleAr: 'قلق الامتحان',
            categoryAr: 'نفسي',
            supports: [],
            supportStudents: [],
            supportCounselors: [],
            requiredProcedures: [],
            directionSheds: [],
          },
          notes: 'ملاحظة داخلية للمستشار',
          confidentialNotes: 'سر مهني لا يطبع',
        }),
        interview({ id: 3, number: 3, formattedNumber: '03/2026', outcome: 'REFERRED' }),
      ],
      total: 57,
      counts: { all: 57, scheduled: 11, inProgress: 13, done: 29, cancelled: 4 },
    });

    it('prints the outcome label of every outcome, CONTINUE included', async () => {
      const text = await renderPdfText(renderer, 'interviews-report.typ', studioInput(page));

      expectPrinted(text, 'تمت المعالجة');
      expectPrinted(text, 'تتواصل المتابعة');
      expectPrinted(text, 'توجيه / إحالة');
    });

    it('prints the diagnosis column', async () => {
      const text = await renderPdfText(renderer, 'interviews-report.typ', studioInput(page));

      expectPrinted(text, 'التشخيص');
      expectPrinted(text, 'قلق الامتحان');
    });

    it('summary comes from the server counts, in-progress and cancelled included', async () => {
      const text = await renderPdfText(renderer, 'interviews-report.typ', studioInput(page));

      for (const label of ['المجموع', 'المبرمجة', 'الجارية', 'المنجزة', 'الملغاة']) {
        expectPrinted(text, label);
      }
      expect(text.numbersBetween('تقرير المقابلات الإرشادية', 'المقابلات المسجلة')).toEqual([4, 11, 13, 29, 57]);
    });

    it('prints the Algiers day of the interview timestamp, not the raw timestamp', async () => {
      const late = interviewsPage({
        items: [interview({ conductedAt: '2026-11-05T23:30:00.000Z' })],
      });
      const text = await renderPdfText(renderer, 'interviews-report.typ', studioInput(late));

      expectPrinted(text, '2026-11-06');
      expectNotPrinted(text, '2026-11-05T23:30:00.000Z');
    });

    it('says when the list shows only the first interviews of the total', async () => {
      const text = await renderPdfText(renderer, 'interviews-report.typ', studioInput(page));

      expectPrinted(text, 'يعرض الجدول أول 3 مقابلة من أصل 57.');
    });

    it('says nothing about truncation when every interview is listed', async () => {
      const full = interviewsPage({ items: [interview(), interview({ id: 2, number: 2 })], total: 2 });
      const text = await renderPdfText(renderer, 'interviews-report.typ', studioInput(full));

      expectNotPrinted(text, 'يعرض الجدول');
    });

    it('never prints notes or confidential notes', async () => {
      const text = await renderPdfText(renderer, 'interviews-report.typ', studioInput(page));

      expectNotPrinted(text, 'ملاحظة داخلية للمستشار');
      expectNotPrinted(text, 'سر مهني لا يطبع');
    });
  });

  describe('follow-ups-report', () => {
    it('summary comes from the server stats', async () => {
      const page = followUpsPage({
        items: [followUpRow(), followUpRow({ id: 2, number: 2, status: 'RESOLVED', closedOn: '2026-11-20' })],
        total: 2,
        stats: { total: 143, closed: 58 },
      });
      const text = await renderPdfText(renderer, 'follow-ups-report.typ', studioInput(page));

      expect(text.numbersBetween('تقرير حالات المتابعة الفردية والجماعية', 'الحالات المسجلة')).toEqual([58, 85, 143]);
      expectNotPrinted(text, 'يعرض الجدول');
    });

    it('says when the list shows only the first rows of the total', async () => {
      const page = followUpsPage({
        items: [followUpRow(), followUpRow({ id: 2, number: 2 })],
        total: 143,
        stats: { total: 143, closed: 58 },
      });
      const text = await renderPdfText(renderer, 'follow-ups-report.typ', studioInput(page));

      expectPrinted(text, 'يعرض الجدول أول 2 حالة من أصل 143.');
    });
  });

  describe('journal-daily', () => {
    const report = journalDaily({
      period: { label: '2026-12-02', from: '2026-12-02', to: '2026-12-02' },
      rows: [
        { activityType: 'INTERVIEW', count: 2, beneficiaries: 2, minutes: 90 },
        { activityType: 'INFORMATION_SESSION', count: 1, beneficiaries: 35, minutes: 60 },
      ],
      entries: [
        journalEntry({ date: '2026-12-02', beneficiaries: 37, durationMinutes: 25 }),
      ],
    });

    it('title carries the period label and its from → to range', async () => {
      const text = await renderPdfText(renderer, 'journal-daily.typ', studioInput(report));

      expectPrinted(text, 'التقرير اليومي للنشاطات — 2026-12-02 من 2026-12-02 إلى 2026-12-02');
    });

    it('tally prints hours, not minutes', async () => {
      const text = await renderPdfText(renderer, 'journal-daily.typ', studioInput(report));

      expectPrinted(text, 'الساعات');
      expectPrinted(text, '1.5');
      expectPrinted(text, '2.5');
      expectNotPrinted(text, 'المدة (دقيقة)');
    });

    it('entries print their date and beneficiaries', async () => {
      const text = await renderPdfText(renderer, 'journal-daily.typ', studioInput(report));

      expectPrinted(text, 'التاريخ');
      expectPrinted(text, 'المستفيدون');
      expectPrinted(text, '37');
      // Three times in the title, once in the entry's date cell.
      expect(text.count('2026-12-02')).toBe(4);
    });
  });
});
