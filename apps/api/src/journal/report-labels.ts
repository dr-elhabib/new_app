import type { OfficialReportKind, SchoolType } from '@oriachad/shared';

export const OFFICIAL_REPORT_TITLES: Record<OfficialReportKind, string> = {
  monthly: 'التقرير الشهري لنشاطات مستشاري التوجيه',
  term: 'التقرير الفصلي لنشاطات مستشاري التوجيه',
  annual: 'التقرير السنوي لنشاطات مستشاري التوجيه',
};

const MONTHS_AR = [
  'جانفي',
  'فيفري',
  'مارس',
  'أفريل',
  'ماي',
  'جوان',
  'جويلية',
  'أوت',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
] as const;

const TERMS_AR: Record<string, string> = {
  T1: 'الفصل الأول',
  T2: 'الفصل الثاني',
  T3: 'الفصل الثالث',
};

const DAY_FMT = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { dateStyle: 'full' });
const MEDIUM_FMT = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { dateStyle: 'medium' });

function parseDay(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00`);
}

export function formatDayAr(isoDate: string): string {
  return DAY_FMT.format(parseDay(isoDate));
}

export function formatDateRangeAr(startIso: string, endIso: string): string {
  if (startIso === endIso) return formatDayAr(startIso);
  return MEDIUM_FMT.formatRange(parseDay(startIso), parseDay(endIso));
}

export function formatPercentAr(value: number): string {
  return `${Math.round(value)}%`;
}

export function formatReportPeriodAr(kind: OfficialReportKind, label: string): string {
  if (kind === 'monthly') {
    const match = /^(\d{4})-(\d{2})$/.exec(label);
    const month = match ? MONTHS_AR[Number(match[2]) - 1] : undefined;
    return match && month ? `${month} ${match[1]}` : label;
  }
  if (kind === 'term') return TERMS_AR[label] ?? label;
  return `السنة الدراسية ${label}`;
}

export function subHeaderTitle(kind: OfficialReportKind, periodAr: string): string {
  return kind === 'monthly' ? `تقرير نشاطات لشهر "${periodAr}"` : `تقرير نشاطات ${periodAr}`;
}

export function previousYearLabel(yearLabel: string): string {
  const match = /^(\d{4})\/(\d{4})$/.exec(yearLabel);
  if (!match) return yearLabel;
  return `${Number(match[1]) - 1}/${Number(match[2]) - 1}`;
}

export const REPORT_STATIC_LABELS = {
  ministry: 'الجمهورية الجزائرية الديمقراطية الشعبية',
  education: 'وزارة التربية الوطنية',
  center: 'مركز التوجيه المدرسي والمهني: ....................................',
  directorSign: 'مدير المؤسسة',
  adviserSign: 'مستشار التوجيه',
  axis1Heading: '1) إحصائيات قطاع التدخل',
  axis2Heading: '2) محور الإعلام',
  axis3Heading: '3) محور التوجيه المدرسي',
  axis4Heading: '4) محور التكفل النفسي والمتابعة النفسية',
  axis5Heading: '5) محور التقويم',
  axis6Heading: '6) ملاحظات واقتراحات',
  sectorLevel: 'المستوى',
  sectorStream: 'الشعبة',
  sectorStudents: 'عدد التلاميذ',
  sectorRepeaters: 'المعيدون',
  sectorGirls: 'إناث',
  sectorBoys: 'ذكور',
  sectorTotal: 'المجموع',
  infoStudentsCaption: 'إعلام التلاميذ',
  infoTeachersCaption: 'إعلام الأساتذة',
  colNum: 'الرقم',
  colAudience: 'المعنيون بالإعلام',
  colClassCount: 'عدد الأفواج',
  colProgress: 'نسبة الإنجاز',
  colPeriod: 'فترة الإنجاز',
  colSessionContent: 'مضمون الحصة',
  colTools: 'الوسائل المستعملة',
  colNotes: 'ملاحظات',
  colActivity: 'النشاط',
  careInterviewsCaption: 'المقابلات مع التلاميذ',
  careGeneralCaption: 'المقابلات العامة',
  careFollowupsCaption: 'متابعة التلاميذ',
  careColLevel: 'المستوى',
  careColGroup: 'الفئة',
  careColCount: 'العدد',
  careColTopic: 'الموضوع',
  careColIntervention: 'طبيعة التدخل',
  careTotalAbbr: 'مج',
  careSampleStatus: 'أنجز / لم ينجز',
  careSampleCount: 'عدد التلاميذ',
  careSampleProblems: 'أهم المشاكل المسجلة',
  careRepeatersIntervention: 'طبيعة التدخل:',
  evalExamComment: 'التعليق:',
  evalSupport: 'المشاركة في عمليتي الدعم والاستدراك',
  evalOther: 'نشاطات أخرى',
  evalPhenomena: 'أهم الظواهر',
  evalRemedies: 'أساليبك العلاجية',
  evalCouncils: 'المجالس التي شاركت فيها',
  evalActivities: 'المشاركة في بعض النشاطات',
  freeCommentLabel: 'ملاحظات عامة:',
  freeDifficultiesLabel: 'الصعوبات المعترضة والاقتراحات:',
  tallyHeading: 'حصيلة النشاطات حسب النوع',
  tallyType: 'نوع النشاط',
  tallyCount: 'العدد',
  tallyBeneficiaries: 'المستفيدون',
  tallyHours: 'الساعات',
  tallyTotal: 'المجموع',
} as const;

/** Minutes as hours with one decimal, as the journal tally has always printed them. */
export function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1);
}

export const CARE_GENERAL_GROUPS = [
  { key: 'teachers', label: 'أساتذة' },
  { key: 'administrators', label: 'إداريين' },
  { key: 'parents', label: 'أولياء' },
  { key: 'university', label: 'طلبة جامعيين' },
] as const;

export const CARE_BLANK_ITEMS = [
  { key: 'remedial', title: 'متابعة التلاميذ المستدركين' },
  { key: 'listening', title: 'خلايا الإصغاء' },
  { key: 'docs', title: 'خلايا الإعلام والتوثيق' },
  { key: 'survey', title: 'الاستقصاء حول التكوين' },
  { key: 'visits', title: 'المؤسسات المزارة' },
] as const;

export const EXAM_LAYOUTS: Partial<Record<SchoolType, { title: string; columns: readonly string[] }>> = {
  SECONDARY: {
    title: 'تحليل نتائج شهادة البكالوريا',
    columns: ['الشعبة', 'عدد المترشحين', 'عدد الناجحين', 'نسبة النجاح'],
  },
  MIDDLE: {
    title: 'تحليل نتائج شهادة التعليم المتوسط',
    columns: ['القسم', 'عدد المترشحين', 'عدد الناجحين', 'نسبة النجاح'],
  },
};
