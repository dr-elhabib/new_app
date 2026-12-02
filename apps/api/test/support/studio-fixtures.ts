import {
  PERIOD_TIMES,
  TaskStatus,
  TimeType,
  type DocumentEdits,
  type FollowUpRow,
  type InterviewView,
  type InterviewsPage,
  type JournalEntryView,
  type JournalReport,
  type PrintHeader,
  type ProgramItemView,
  type TaskStepView,
  type TaskView,
  type TechnicalCardDetail,
  type TechnicalCardRow,
  type WeekSlotView,
  type WeekView,
} from '@oriachad/shared';
import type { FollowUpsService } from '../../src/casework/follow-ups.service';

/**
 * Typed fixtures for the generic Document Studio templates. Each one has the exact shape of the
 * API response the web studio fetches (its `source` URL) and posts back as the template's data.
 */

/** What `GET /follow-ups?limit=…` answers (a page, not the bare-array variant). */
export type FollowUpsPage = Exclude<Awaited<ReturnType<FollowUpsService['list']>>, FollowUpRow[]>;

/** The header `TypstService` merges into every template's data: the print header + adviser. */
export const STUDIO_HEADER: PrintHeader & { adviserName: string } = {
  wilaya: 'مديرية التربية لولاية الوادي',
  establishmentName: 'ثانوية الإدريسي',
  schoolYearLabel: '2026/2027',
  documentTitle: '',
  adviserName: 'أ. كحلة محمد الحبيب',
};

export const EMPTY_EDITS: DocumentEdits = { overrides: {}, hidden: [] };

/**
 * The compile input of a generic template, as `TypstService` builds it from the studio's post:
 * an array response is wrapped as `items`, then the server header is merged in.
 */
export function studioInput(source: object | readonly object[], extra: Record<string, unknown> = {}) {
  const base = Array.isArray(source) ? { items: source } : source;
  return { data: { ...base, ...extra, header: STUDIO_HEADER }, edits: EMPTY_EDITS };
}

export function programItem(over: Partial<ProgramItemView> = {}): ProgramItemView {
  return {
    id: 1,
    technicalCardId: 10,
    categoryCode: 'INFO',
    categoryNameAr: 'الإعلام',
    titleAr: 'حملة إعلامية',
    classIds: [],
    plannedStart: '2026-10-01',
    plannedEnd: '2026-10-15',
    status: TaskStatus.DONE,
    statusReason: null,
    startedAt: '2026-10-01T07:30:00.000Z',
    doneAt: '2026-10-14T23:15:00.000Z',
    overdue: false,
    progress: { done: 2, total: 2 },
    ...over,
  };
}

export function taskStep(over: Partial<TaskStepView> = {}): TaskStepView {
  return {
    position: 1,
    titleAr: 'إرسال الدعوات',
    kind: 'MANUAL',
    target: null,
    dependsOnPositions: [],
    doneOn: '2026-11-02',
    note: null,
    attachmentFileId: null,
    done: true,
    blocked: false,
    completionMode: 'MANUAL',
    autoSourceRef: null,
    suggestedDone: false,
    ...over,
  };
}

export function taskView(over: Partial<TaskView> = {}): TaskView {
  return {
    ...programItem({
      id: 5,
      titleAr: 'لقاء مع أولياء الأمور',
      plannedStart: '2026-11-01',
      plannedEnd: '2026-11-10',
      status: TaskStatus.IN_PROGRESS,
      doneAt: null,
      progress: { done: 1, total: 2 },
    }),
    feedback: 'تم بنجاح',
    steps: [taskStep(), taskStep({ position: 2, titleAr: 'عقد اللقاء', done: false, doneOn: null })],
    ...over,
  };
}

export function weekSlot(over: Partial<WeekSlotView> = {}): WeekSlotView {
  return {
    id: 1,
    day: 0,
    period: 1,
    programItemId: null,
    classId: null,
    titleAr: 'مقابلة فردية',
    note: null,
    isCustom: true,
    ...over,
  };
}

export function weekView(over: Partial<WeekView> = {}): WeekView {
  return {
    week: 3,
    dates: ['2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08'],
    holidayDays: [false, false, false, false, false],
    slots: [weekSlot()],
    ...over,
  };
}

/** The extra data the web studio posts with the week program (see the studio page). */
export const WEEK_STUDIO_EXTRA = { periodTimes: PERIOD_TIMES };

export function cardRow(over: Partial<TechnicalCardRow> = {}): TechnicalCardRow {
  return {
    id: 12,
    titleAr: 'بطاقة التوجيه المدرسي',
    category: 'GUIDANCE',
    origin: 'OWN',
    isModified: false,
    updateAvailable: false,
    stepsCount: 4,
    ...over,
  };
}

export function cardDetail(over: Partial<TechnicalCardDetail> = {}): TechnicalCardDetail {
  return {
    id: 12,
    adviserId: 7,
    schoolYearId: 2,
    sourceCardId: null,
    sourceVersion: null,
    isModified: false,
    origin: 'OWN',
    titleAr: 'بطاقة التوجيه المدرسي',
    category: 'GUIDANCE',
    categoryId: 3,
    categoryLookup: { id: 3, nameAr: 'التوجيه المدرسي', code: 'GUIDANCE', nameEn: 'Guidance', archivedAt: null },
    timeType: TimeType.TEMPORARY,
    materielToots: 'مطويات، جهاز عرض',
    feedback: null,
    plannedStart: '2026-10-04',
    plannedEnd: '2026-10-29',
    steps: [
      {
        id: 1,
        position: 1,
        titleAr: 'التحضير',
        kind: 'MANUAL',
        target: 'قائمة الأقسام',
        dependsOnPositions: [],
        origin: 'OWN',
      },
    ],
    audiences: [{ id: 1, nameAr: 'السنة الأولى ثانوي', archivedAt: null }],
    objectives: [{ id: 1, contentAr: 'توعية التلاميذ بالشعب', archivedAt: null }],
    humanTools: [{ id: 1, firstName: 'سمير', lastName: 'بوزيد', address: null, archivedAt: null }],
    diagnoses: [],
    officialTexts: [
      { id: 1, number: '15/2019', titleAr: 'المنشور الإطاري', date: '2019-09-01', categoryId: 1, archivedAt: null },
    ],
    updateAvailable: false,
    changelog: [],
    ...over,
  };
}

export function interview(over: Partial<InterviewView> = {}): InterviewView {
  return {
    id: 1,
    adviserId: 7,
    schoolYearId: 2,
    number: 1,
    formattedNumber: '01/2026',
    kind: 'INDIVIDUAL',
    studentId: 40,
    groupId: null,
    withParent: false,
    scheduledAt: '2026-11-05T08:00:00.000Z',
    conductedAt: '2026-11-05T09:00:00.000Z',
    status: 'DONE',
    diagnosisSnapshot: null,
    tickedSupportKeys: [],
    selectedResourceIds: {
      supportStudentIds: [],
      supportCounselorIds: [],
      requiredProcedureIds: [],
      directionShedIds: [],
    },
    notes: null,
    confidentialNotes: null,
    outcome: null,
    nextStep: null,
    followUpId: null,
    clientSubmissionId: null,
    student: { id: 40, fullName: 'أحمد بن علي', normalizedName: 'احمد بن علي', classCode: '1AS1' },
    group: null,
    createdAt: '2026-11-05T08:00:00.000Z',
    updatedAt: '2026-11-05T09:00:00.000Z',
    ...over,
  };
}

export function interviewsPage(over: Partial<InterviewsPage> = {}): InterviewsPage {
  return {
    items: [interview()],
    total: 1,
    counts: { all: 1, scheduled: 0, inProgress: 0, done: 1, cancelled: 0 },
    ...over,
  };
}

export function followUpRow(over: Partial<FollowUpRow> = {}): FollowUpRow {
  return {
    id: 1,
    number: 1,
    kind: 'INDIVIDUAL',
    studentId: 40,
    studentName: 'سارة محمد',
    groupId: null,
    groupName: null,
    diagnosisId: null,
    diagnosisTitle: null,
    titleAr: 'متابعة بيداغوجية',
    description: null,
    resourceUrl: null,
    status: 'OPEN',
    openedOn: '2026-10-12',
    closedOn: null,
    lastActivityOn: '2026-11-01',
    stale: false,
    ...over,
  };
}

export function followUpsPage(over: Partial<FollowUpsPage> = {}): FollowUpsPage {
  return {
    items: [followUpRow()],
    total: 1,
    stats: { total: 1, closed: 0 },
    ...over,
  };
}

export function journalEntry(over: Partial<JournalEntryView> = {}): JournalEntryView {
  return {
    id: 1,
    date: '2026-12-02',
    activityType: 'INTERVIEW',
    titleAr: 'مقابلة إرشادية',
    audience: '1AS1',
    beneficiaries: 1,
    durationMinutes: 25,
    notes: 'متابعة',
    sourceKind: null,
    sourceId: null,
    ...over,
  };
}

export function journalDaily(over: Partial<JournalReport> = {}): JournalReport {
  return {
    kind: 'daily',
    period: { label: '2026-12-02', from: '2026-12-02', to: '2026-12-02' },
    rows: [{ activityType: 'INTERVIEW', count: 2, beneficiaries: 2, minutes: 45 }],
    entries: [journalEntry()],
    ...over,
  };
}
