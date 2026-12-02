import {
  AppError,
  DEFAULT_DOCUMENT_LAYOUT,
  ErrorCode,
  JOURNAL_ACTIVITY_AR,
  LEVELS_BY_SCHOOL_TYPE,
  Level,
  SchoolType,
  formatLevelAr,
  todayInAlgiers,
  type CareLevelCountView,
  type CustomDocumentBlock,
  type FieldCapability,
  type FieldStyle,
  type JournalReport,
  type OfficialDatedItemView,
  type OfficialReportKind,
  type OfficialReportView,
  type PrintHeader,
  type DocumentEdits,
  type DocumentLayoutSettings,
  type RichText,
  type SectorGroupView,
  type SectorLevelView,
  type TableEdit,
} from '@oriachad/shared';
import {
  CARE_BLANK_ITEMS,
  CARE_GENERAL_GROUPS,
  EXAM_LAYOUTS,
  OFFICIAL_REPORT_TITLES,
  REPORT_STATIC_LABELS,
  formatDateRangeAr,
  formatDayAr,
  formatHours,
  formatPercentAr,
  formatReportPeriodAr,
  previousYearLabel,
  subHeaderTitle,
} from './report-labels';

export const SECTION_IDS = [
  'cover',
  'sector',
  'information',
  'guidance',
  'care',
  'evaluation',
  'free-text',
  'signatures',
  'tally',
] as const;

export interface SectorTemplateRow {
  levelCode: string;
  levelLabelId: string;
  isFirstInLevel: boolean;
  levelRowSpan: number;
  streamLabelId: string;
  cells: string[];
}

export interface TemplateRows {
  sectorByStream: boolean;
  sector: SectorTemplateRow[];
  infoStudents: string[][];
  infoTeachers: string[][];
  guidance: string[][];
  careInterviews: string[][];
  careGeneral: string[][];
  careFollowups: string[][];
  careSample: string[][];
  careBlankItems: Array<{ titleId: string; bodyId: string; lines: number }>;
  hasExam: boolean;
  examHeaderIds: string[];
  examRows: string[][];
  evalItems: Array<{ titleId: string; bodyId: string; lines: number }>;
  /** Appendix: the journal tally, one row per activity type (type, count, beneficiaries, hours). */
  tally: string[][];
  tallyTotal: string[];
}

export interface ReportDefaults {
  schoolType: SchoolType;
  kind: OfficialReportKind;
  values: Record<string, RichText>;
  caps: Record<string, FieldCapability>;
  rows: TemplateRows;
}

export interface TemplateInput extends ReportDefaults {
  hidden: string[];
  styles: Record<string, FieldStyle>;
  customBlocks: Record<string, CustomDocumentBlock[]>;
  pageBreaksBefore: Record<string, boolean>;
  layout: DocumentLayoutSettings;
}

type CountKey = 'girls' | 'boys' | 'total' | 'repeatGirls' | 'repeatBoys' | 'repeatTotal';

const COUNT_COLUMNS: ReadonlyArray<{ key: CountKey; slug: string }> = [
  { key: 'girls', slug: 'girls' },
  { key: 'boys', slug: 'boys' },
  { key: 'total', slug: 'total' },
  { key: 'repeatGirls', slug: 'repeat-girls' },
  { key: 'repeatBoys', slug: 'repeat-boys' },
  { key: 'repeatTotal', slug: 'repeat-total' },
];

type Counts = Pick<SectorGroupView, CountKey>;

const ZERO_COUNTS: Counts = {
  girls: 0,
  boys: 0,
  total: 0,
  repeatGirls: 0,
  repeatBoys: 0,
  repeatTotal: 0,
};

const FIRST_YEAR_STREAMS = [
  { code: 'ST', label: 'ج م ع وتك' },
  { code: 'L', label: 'ج م آداب' },
] as const;

const UPPER_STREAMS = [
  { code: 'SE', label: 'علوم تجريبية' },
  { code: 'LP', label: 'آداب وفلسفة' },
  { code: 'GE', label: 'تسيير واقتصاد' },
  { code: 'M', label: 'رياضيات' },
  { code: 'TM', label: 'تقني رياضي' },
] as const;

const SECTOR_STREAMS_BY_LEVEL: Partial<Record<Level, ReadonlyArray<{ code: string; label: string }>>> = {
  [Level.AS1]: FIRST_YEAR_STREAMS,
  [Level.AS2]: UPPER_STREAMS,
  [Level.AS3]: UPPER_STREAMS,
};

function slugId(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'x';
}

function plain(text: string): RichText {
  return [{ kind: 'p', runs: [{ text }] }];
}

function datedListRich(items: readonly OfficialDatedItemView[]): RichText {
  if (items.length === 0) return plain('');
  return items.map((item) => ({
    kind: 'li',
    runs: [{ text: `${formatDayAr(item.date)} — ${item.titleAr}` }],
  }));
}

function sumCounts(groups: readonly Counts[]): Counts {
  return groups.reduce<Counts>(
    (acc, g) => ({
      girls: acc.girls + g.girls,
      boys: acc.boys + g.boys,
      total: acc.total + g.total,
      repeatGirls: acc.repeatGirls + g.repeatGirls,
      repeatBoys: acc.repeatBoys + g.repeatBoys,
      repeatTotal: acc.repeatTotal + g.repeatTotal,
    }),
    ZERO_COUNTS,
  );
}

class FieldRegistry {
  readonly values: Record<string, RichText> = {};
  readonly caps: Record<string, FieldCapability> = {};

  inline(id: string, text: string): string {
    this.values[id] = plain(text);
    this.caps[id] = 'inline';
    return id;
  }

  block(id: string, value: RichText): string {
    this.values[id] = value;
    this.caps[id] = 'block';
    return id;
  }

  blankGrid(prefix: string, rowCount: number, colCount: number): string[][] {
    return Array.from({ length: rowCount }, (_, r) =>
      Array.from({ length: colCount }, (_, c) => this.inline(`${prefix}.blank.${r + 1}.${c + 1}`, '')),
    );
  }
}

function buildStaticAndCoverFields(
  reg: FieldRegistry,
  view: OfficialReportView,
  header: PrintHeader,
  kind: OfficialReportKind,
  today: string,
): void {
  const periodAr = formatReportPeriodAr(kind, view.period.label);
  const dateAr = formatDayAr(today);

  const wilaya = header.wilaya.trim();
  const directorate = wilaya.startsWith('مديرية التربية') ? wilaya : `مديرية التربية لولاية ${wilaya}`;
  const wilayaCity = wilaya.replace(/^مديرية التربية لولاية\s+/, '');

  reg.inline('cover.ministry', REPORT_STATIC_LABELS.ministry);
  reg.inline('cover.education', REPORT_STATIC_LABELS.education);
  reg.inline('cover.wilaya', directorate);
  reg.inline('cover.establishment', header.establishmentName);
  reg.inline('cover.year', `السنة الدراسية: ${header.schoolYearLabel}`);
  reg.inline('cover.title', OFFICIAL_REPORT_TITLES[kind]);
  reg.inline('cover.center', REPORT_STATIC_LABELS.center);
  reg.inline('cover.period', periodAr);
  reg.inline('cover.date', dateAr);
  reg.inline('cover.sign.director', REPORT_STATIC_LABELS.directorSign);
  reg.inline('cover.sign.adviser', REPORT_STATIC_LABELS.adviserSign);

  reg.inline('header.establishment', header.establishmentName);
  reg.inline('header.adviser', `مستشار(ة) التوجيه: ${view.adviserName}`);
  reg.inline('title.main', subHeaderTitle(kind, periodAr));

  reg.inline('axis1.heading', REPORT_STATIC_LABELS.axis1Heading);
  reg.inline('axis2.heading', REPORT_STATIC_LABELS.axis2Heading);
  reg.inline('axis3.heading', REPORT_STATIC_LABELS.axis3Heading);
  reg.inline('axis4.heading', REPORT_STATIC_LABELS.axis4Heading);
  reg.inline('axis5.heading', REPORT_STATIC_LABELS.axis5Heading);
  reg.inline('free.heading', REPORT_STATIC_LABELS.axis6Heading);

  reg.inline('free.comment.label', REPORT_STATIC_LABELS.freeCommentLabel);
  reg.block('free.comment', plain(''));
  reg.inline('free.difficulties.label', REPORT_STATIC_LABELS.freeDifficultiesLabel);
  reg.block('free.difficulties', plain(''));

  reg.inline('sign.place', `حرر بـ ${wilayaCity} في:`);
  reg.inline('sign.date', dateAr);
  reg.inline('sign.director', REPORT_STATIC_LABELS.directorSign);
  reg.inline('sign.adviser', REPORT_STATIC_LABELS.adviserSign);
}

function buildSectorRows(reg: FieldRegistry, schoolType: SchoolType, levels: readonly SectorLevelView[]): {
  sectorByStream: boolean;
  sector: SectorTemplateRow[];
} {
  reg.inline('sector.h.level', REPORT_STATIC_LABELS.sectorLevel);
  reg.inline('sector.h.stream', REPORT_STATIC_LABELS.sectorStream);
  reg.inline('sector.h.students', REPORT_STATIC_LABELS.sectorStudents);
  reg.inline('sector.h.repeaters', REPORT_STATIC_LABELS.sectorRepeaters);
  reg.inline('sector.h.girls', REPORT_STATIC_LABELS.sectorGirls);
  reg.inline('sector.h.boys', REPORT_STATIC_LABELS.sectorBoys);
  reg.inline('sector.h.total', REPORT_STATIC_LABELS.sectorTotal);

  const sectorByStream = schoolType === SchoolType.SECONDARY;
  const fixedLevels = LEVELS_BY_SCHOOL_TYPE[schoolType];
  const fixedLevelSet = new Set<string>(fixedLevels);

  const orderedLevels: Array<{ code: string; label: string; groups: readonly SectorGroupView[] }> = [
    ...fixedLevels.map((lvl) => ({
      code: lvl,
      label: formatLevelAr(lvl),
      groups: levels.find((l) => l.levelCode === lvl)?.groups ?? [],
    })),
    ...levels
      .filter((l) => l.levelCode === null || !fixedLevelSet.has(l.levelCode))
      .map((l) => ({
        code: l.levelCode ?? 'none',
        label: l.levelNameAr,
        groups: l.groups,
      })),
  ];

  const rows: SectorTemplateRow[] = [];
  for (const lvl of orderedLevels) {
    const levelSlug = slugId(lvl.code);
    const levelLabelId = reg.inline(`sector.${levelSlug}.label`, lvl.label);

    const streamEntries: Array<{ code: string; label: string; counts: Counts }> = [];
    if (sectorByStream) {
      const fixedStreams = SECTOR_STREAMS_BY_LEVEL[lvl.code as Level] ?? [];
      const fixedStreamSet = new Set(fixedStreams.map((s) => s.code));
      for (const s of fixedStreams) {
        const found = lvl.groups.find((g) => g.streamCode === s.code);
        streamEntries.push({ code: s.code, label: s.label, counts: found ?? ZERO_COUNTS });
      }
      for (const g of lvl.groups) {
        if (g.streamCode === null || !fixedStreamSet.has(g.streamCode)) {
          streamEntries.push({
            code: g.streamCode ?? 'none',
            label: g.streamNameAr ?? g.streamCode ?? 'غير محدد',
            counts: g,
          });
        }
      }
    } else {
      streamEntries.push({ code: 'all', label: '', counts: sumCounts(lvl.groups) });
    }

    streamEntries.forEach((entry, idx) => {
      const streamSlug = slugId(entry.code);
      const streamLabelId = reg.inline(`sector.${levelSlug}.${streamSlug}.label`, entry.label);
      const cells = COUNT_COLUMNS.map((col) =>
        reg.inline(`sector.${levelSlug}.${streamSlug}.${col.slug}`, String(entry.counts[col.key])),
      );
      rows.push({
        levelCode: lvl.code,
        levelLabelId,
        isFirstInLevel: idx === 0,
        levelRowSpan: streamEntries.length,
        streamLabelId,
        cells,
      });
    });
  }

  const grandTotal = sumCounts(levels.flatMap((l) => l.groups));
  reg.inline('sector.total.label', REPORT_STATIC_LABELS.sectorTotal);
  for (const col of COUNT_COLUMNS) {
    reg.inline(`sector.total.${col.slug}`, String(grandTotal[col.key]));
  }

  return { sectorByStream, sector: rows };
}

function buildInformationRows(reg: FieldRegistry, info: OfficialReportView['information']): {
  infoStudents: string[][];
  infoTeachers: string[][];
} {
  reg.inline('info.students.caption', REPORT_STATIC_LABELS.infoStudentsCaption);
  reg.inline('info.teachers.caption', REPORT_STATIC_LABELS.infoTeachersCaption);
  reg.inline('info.h.num', REPORT_STATIC_LABELS.colNum);
  reg.inline('info.h.audience', REPORT_STATIC_LABELS.colAudience);
  reg.inline('info.h.classes', REPORT_STATIC_LABELS.colClassCount);
  reg.inline('info.h.progress', REPORT_STATIC_LABELS.colProgress);
  reg.inline('info.h.period', REPORT_STATIC_LABELS.colPeriod);
  reg.inline('info.h.content', REPORT_STATIC_LABELS.colSessionContent);
  reg.inline('info.h.tools', REPORT_STATIC_LABELS.colTools);
  reg.inline('info.h.notes', REPORT_STATIC_LABELS.colNotes);

  const infoStudents: string[][] = [];
  info.students.forEach((a, idx) => {
    const p = `activity.${a.programItemId}`;
    infoStudents.push([
      reg.inline(`${p}.num`, String(idx + 1)),
      reg.inline(`${p}.audience`, a.audienceAr),
      reg.inline(`${p}.classes`, String(a.classCount)),
      reg.inline(`${p}.progress`, formatPercentAr(a.progressPct)),
      reg.inline(`${p}.period`, formatDateRangeAr(a.plannedStart, a.plannedEnd)),
      reg.inline(`${p}.title`, a.titleAr),
      reg.inline(`${p}.tools`, ''),
      reg.inline(`${p}.notes`, a.feedback ?? ''),
    ]);
  });
  info.sessions.forEach((s, idx) => {
    const p = `info.session.${idx + 1}`;
    infoStudents.push([
      reg.inline(`${p}.num`, String(info.students.length + idx + 1)),
      reg.inline(`${p}.audience`, s.audienceAr ?? ''),
      reg.inline(`${p}.classes`, ''),
      reg.inline(`${p}.progress`, ''),
      reg.inline(`${p}.period`, formatDayAr(s.date)),
      reg.inline(`${p}.title`, s.titleAr),
      reg.inline(`${p}.tools`, ''),
      reg.inline(`${p}.notes`, ''),
    ]);
  });
  if (infoStudents.length === 0) {
    infoStudents.push(...reg.blankGrid('info.students', 3, 8));
  }

  const infoTeachers = reg.blankGrid('info.teachers', 3, 6);
  return { infoStudents, infoTeachers };
}

function buildGuidanceRows(reg: FieldRegistry, guidance: OfficialReportView['guidance']): string[][] {
  reg.inline('guidance.h.activity', REPORT_STATIC_LABELS.colActivity);
  reg.inline('guidance.h.period', REPORT_STATIC_LABELS.colPeriod);
  reg.inline('guidance.h.notes', REPORT_STATIC_LABELS.colNotes);

  if (guidance.length === 0) return reg.blankGrid('guidance', 3, 3);
  return guidance.map((a) => {
    const p = `activity.${a.programItemId}`;
    return [
      reg.inline(`${p}.title`, a.titleAr),
      reg.inline(`${p}.period`, formatDateRangeAr(a.plannedStart, a.plannedEnd)),
      reg.inline(`${p}.notes`, a.feedback ?? ''),
    ];
  });
}

function buildCareLevelRows(
  reg: FieldRegistry,
  prefix: string,
  schoolType: SchoolType,
  counts: readonly CareLevelCountView[],
): { rows: string[][]; totalCountId: string } {
  const fixedLevels = LEVELS_BY_SCHOOL_TYPE[schoolType];
  const fixedSet = new Set<string>(fixedLevels);
  const items = [
    ...fixedLevels.map((lvl) => {
      const found = counts.find((c) => c.levelCode === lvl);
      return { code: lvl, label: formatLevelAr(lvl), count: found?.count ?? 0, topics: found?.topicsAr ?? [] };
    }),
    ...counts
      .filter((c) => c.levelCode === null || !fixedSet.has(c.levelCode))
      .map((c) => ({ code: c.levelCode ?? 'none', label: c.levelNameAr, count: c.count, topics: c.topicsAr })),
  ];

  const rows = items.map((item) => {
    const p = `${prefix}.${slugId(item.code)}`;
    return [
      reg.inline(`${p}.level`, item.label),
      reg.inline(`${p}.count`, String(item.count)),
      reg.inline(`${p}.topics`, item.topics.join('، ')),
      reg.inline(`${p}.intervention`, ''),
      reg.inline(`${p}.notes`, ''),
    ];
  });
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  const totalCountId = reg.inline(`${prefix}.total.count`, String(total));
  return { rows, totalCountId };
}

function buildCareFields(reg: FieldRegistry, view: OfficialReportView) {
  reg.inline('care.interviews.caption', REPORT_STATIC_LABELS.careInterviewsCaption);
  reg.inline('care.general.caption', REPORT_STATIC_LABELS.careGeneralCaption);
  reg.inline('care.followups.caption', REPORT_STATIC_LABELS.careFollowupsCaption);
  reg.inline('care.h.level', REPORT_STATIC_LABELS.careColLevel);
  reg.inline('care.h.group', REPORT_STATIC_LABELS.careColGroup);
  reg.inline('care.h.count', REPORT_STATIC_LABELS.careColCount);
  reg.inline('care.h.topic', REPORT_STATIC_LABELS.careColTopic);
  reg.inline('care.h.intervention', REPORT_STATIC_LABELS.careColIntervention);
  reg.inline('care.h.notes', REPORT_STATIC_LABELS.colNotes);
  reg.inline('care.total.label', REPORT_STATIC_LABELS.careTotalAbbr);

  const interviews = buildCareLevelRows(reg, 'care', view.schoolType, view.care.studentInterviews);
  reg.inline('care.interviews.total.count', reg.values[interviews.totalCountId]?.[0]?.runs[0]?.text ?? '0');
  const followups = buildCareLevelRows(reg, 'care.followup', view.schoolType, view.care.followUps);

  const careGeneral = CARE_GENERAL_GROUPS.map((g) => {
    const p = `care.general.${g.key}`;
    const count = g.key === 'parents' ? String(view.care.parentInterviews) : '';
    return [
      reg.inline(`${p}.label`, g.label),
      reg.inline(`${p}.count`, count),
      reg.inline(`${p}.topic`, ''),
      reg.inline(`${p}.intervention`, ''),
      reg.inline(`${p}.notes`, ''),
    ];
  });

  const newLevel = view.schoolType === SchoolType.SECONDARY ? Level.AS1 : Level.AM1;
  reg.inline('care.sample.caption', `عينة التلاميذ الجدد (${formatLevelAr(newLevel)})`);
  reg.inline('care.sample.h.status', REPORT_STATIC_LABELS.careSampleStatus);
  reg.inline('care.sample.h.count', REPORT_STATIC_LABELS.careSampleCount);
  reg.inline('care.sample.h.problems', REPORT_STATIC_LABELS.careSampleProblems);
  const careSample = reg.blankGrid('care.sample', 1, 3);

  reg.inline(
    'care.repeaters.title',
    `عينة التلاميذ المعيدين: العدد ${view.care.repeaters.total}، منهم إناث ${view.care.repeaters.girls}`,
  );
  reg.inline('care.repeaters.label', REPORT_STATIC_LABELS.careRepeatersIntervention);
  reg.block('care.repeaters.intervention', plain(''));

  const careBlankItems = CARE_BLANK_ITEMS.map((item) => ({
    titleId: reg.inline(`care.item.${item.key}.title`, item.title),
    bodyId: reg.block(`care.item.${item.key}.body`, plain('')),
    lines: 2,
  }));

  return {
    careInterviews: interviews.rows,
    careGeneral,
    careFollowups: followups.rows,
    careSample,
    careBlankItems,
  };
}

function buildEvaluationFields(
  reg: FieldRegistry,
  view: OfficialReportView,
  yearLabel: string,
): Pick<TemplateRows, 'hasExam' | 'examHeaderIds' | 'examRows' | 'evalItems'> {
  const exam = EXAM_LAYOUTS[view.schoolType];
  let examHeaderIds: string[] = [];
  let examRows: string[][] = [];
  if (exam) {
    reg.inline('eval.exam.title', exam.title);
    reg.inline('eval.exam.session', `دورة ${previousYearLabel(yearLabel)}`);
    examHeaderIds = exam.columns.map((col, idx) => reg.inline(`eval.exam.h.${idx + 1}`, col));
    examRows = reg.blankGrid('eval.exam', 3, exam.columns.length);
    reg.inline('eval.exam.comment.label', REPORT_STATIC_LABELS.evalExamComment);
    reg.block('eval.exam.comment', plain(''));
  }

  const evalItems = [
    {
      titleId: reg.inline('eval.support.title', REPORT_STATIC_LABELS.evalSupport),
      bodyId: reg.block('eval.support.body', plain('')),
      lines: 2,
    },
    {
      titleId: reg.inline('eval.other.title', REPORT_STATIC_LABELS.evalOther),
      bodyId: reg.block('eval.other.body', datedListRich(view.evaluation.otherActivities)),
      lines: 2,
    },
    {
      titleId: reg.inline('eval.phenomena.title', REPORT_STATIC_LABELS.evalPhenomena),
      bodyId: reg.block('eval.phenomena.body', plain('')),
      lines: 3,
    },
    {
      titleId: reg.inline('eval.remedies.title', REPORT_STATIC_LABELS.evalRemedies),
      bodyId: reg.block('eval.remedies.body', plain('')),
      lines: 3,
    },
    {
      titleId: reg.inline('eval.councils.title', REPORT_STATIC_LABELS.evalCouncils),
      bodyId: reg.block('eval.councils.body', datedListRich(view.evaluation.councils)),
      lines: 2,
    },
    {
      titleId: reg.inline('eval.activities.title', REPORT_STATIC_LABELS.evalActivities),
      bodyId: reg.block('eval.activities.body', plain('')),
      lines: 2,
    },
  ];

  return { hasExam: Boolean(exam), examHeaderIds, examRows, evalItems };
}

/** The appendix «حصيلة النشاطات حسب النوع»: the journal tally over the report's period. */
function buildTallyRows(reg: FieldRegistry, tally: JournalReport): Pick<TemplateRows, 'tally' | 'tallyTotal'> {
  reg.inline('tally.heading', REPORT_STATIC_LABELS.tallyHeading);
  reg.inline('tally.h.type', REPORT_STATIC_LABELS.tallyType);
  reg.inline('tally.h.count', REPORT_STATIC_LABELS.tallyCount);
  reg.inline('tally.h.beneficiaries', REPORT_STATIC_LABELS.tallyBeneficiaries);
  reg.inline('tally.h.hours', REPORT_STATIC_LABELS.tallyHours);

  const rows = tally.rows.map((r) => {
    const p = `tally.${slugId(r.activityType)}`;
    return [
      reg.inline(`${p}.type`, JOURNAL_ACTIVITY_AR[r.activityType]),
      reg.inline(`${p}.count`, String(r.count)),
      reg.inline(`${p}.beneficiaries`, String(r.beneficiaries)),
      reg.inline(`${p}.hours`, formatHours(r.minutes)),
    ];
  });
  const total = tally.rows.reduce(
    (acc, r) => ({
      count: acc.count + r.count,
      beneficiaries: acc.beneficiaries + r.beneficiaries,
      minutes: acc.minutes + r.minutes,
    }),
    { count: 0, beneficiaries: 0, minutes: 0 },
  );
  const tallyTotal = [
    reg.inline('tally.total.type', REPORT_STATIC_LABELS.tallyTotal),
    reg.inline('tally.total.count', String(total.count)),
    reg.inline('tally.total.beneficiaries', String(total.beneficiaries)),
    reg.inline('tally.total.hours', formatHours(total.minutes)),
  ];
  return { tally: rows, tallyTotal };
}

export function buildDefaults(
  view: OfficialReportView,
  tally: JournalReport,
  header: PrintHeader,
  kind: OfficialReportKind,
  today = todayInAlgiers(),
): ReportDefaults {
  const reg = new FieldRegistry();
  buildStaticAndCoverFields(reg, view, header, kind, today);
  const sector = buildSectorRows(reg, view.schoolType, view.sector.levels);
  const info = buildInformationRows(reg, view.information);
  const guidance = buildGuidanceRows(reg, view.guidance);
  const care = buildCareFields(reg, view);
  const evaluation = buildEvaluationFields(reg, view, header.schoolYearLabel);
  const appendix = buildTallyRows(reg, tally);

  return {
    schoolType: view.schoolType,
    kind,
    values: reg.values,
    caps: reg.caps,
    rows: {
      ...sector,
      ...info,
      guidance,
      ...care,
      ...evaluation,
      ...appendix,
    },
  };
}

function isValidInlineValue(value: RichText): boolean {
  return value.length <= 1 && value.every((block) => block.kind === 'p');
}

function applyTableEditToRows(
  tableId: string,
  baseRows: string[][],
  colCount: number,
  edit: TableEdit | undefined,
  values: Record<string, RichText>,
  caps: Record<string, FieldCapability>,
): string[][] {
  if (!edit) return baseRows;
  const deleted = new Set(edit.deletedRowIds);
  const kept = baseRows.filter((row, idx) => !deleted.has(`row-${idx}`) && !(row[0] && deleted.has(row[0])));
  const added = edit.addedRows.map((row) =>
    Array.from({ length: colCount }, (_, colIdx) => {
      const cellId = `added.${tableId}.${row.id}.${colIdx + 1}`;
      const val = row.cells[String(colIdx)] ?? plain('');
      values[cellId] = values[cellId] ?? val;
      caps[cellId] = 'inline';
      return cellId;
    }),
  );
  return [...kept, ...added];
}

function applySectorTableEdits(
  baseRows: SectorTemplateRow[],
  sectorByStream: boolean,
  edit: TableEdit | undefined,
  values: Record<string, RichText>,
  caps: Record<string, FieldCapability>,
): SectorTemplateRow[] {
  if (!edit) return baseRows;
  const deleted = new Set(edit.deletedRowIds);
  const kept = baseRows.filter((r) => !(r.cells[0] && deleted.has(r.cells[0])) && !deleted.has(r.streamLabelId));

  // Recompute isFirstInLevel and levelRowSpan after row deletions
  const countsByLevel = new Map<string, number>();
  for (const r of kept) countsByLevel.set(r.levelCode, (countsByLevel.get(r.levelCode) ?? 0) + 1);
  const seenLevel = new Set<string>();
  const normalized: SectorTemplateRow[] = kept.map((r) => {
    const isFirst = !seenLevel.has(r.levelCode);
    seenLevel.add(r.levelCode);
    return {
      ...r,
      isFirstInLevel: isFirst,
      levelRowSpan: countsByLevel.get(r.levelCode) ?? 1,
    };
  });

  const added: SectorTemplateRow[] = edit.addedRows.map((row) => {
    const levelLabelId = `added.sector.${row.id}.1`;
    const streamLabelId = sectorByStream ? `added.sector.${row.id}.2` : levelLabelId;
    values[levelLabelId] = values[levelLabelId] ?? row.cells['0'] ?? plain('');
    caps[levelLabelId] = 'inline';
    if (sectorByStream) {
      values[streamLabelId] = values[streamLabelId] ?? row.cells['1'] ?? plain('');
      caps[streamLabelId] = 'inline';
    }
    const startCol = sectorByStream ? 2 : 1;
    const cells = Array.from({ length: 6 }, (_, i) => {
      const cellId = `added.sector.${row.id}.${startCol + i + 1}`;
      values[cellId] = values[cellId] ?? row.cells[String(startCol + i)] ?? plain('0');
      caps[cellId] = 'inline';
      return cellId;
    });
    return {
      levelCode: `added-${row.id}`,
      levelLabelId,
      isFirstInLevel: true,
      levelRowSpan: 1,
      streamLabelId,
      cells,
    };
  });

  return [...normalized, ...added];
}

export function applyOverrides(defaults: ReportDefaults, edits: DocumentEdits): TemplateInput {
  const values: Record<string, RichText> = { ...defaults.values };
  const caps: Record<string, FieldCapability> = { ...defaults.caps };

  const tableEdits = edits.tableEdits ?? {};
  const rows: TemplateRows = {
    ...defaults.rows,
    sector: applySectorTableEdits(defaults.rows.sector, defaults.rows.sectorByStream, tableEdits['sector'], values, caps),
    infoStudents: applyTableEditToRows('info-students', defaults.rows.infoStudents, 8, tableEdits['info-students'], values, caps),
    infoTeachers: applyTableEditToRows('info-teachers', defaults.rows.infoTeachers, 6, tableEdits['info-teachers'], values, caps),
    guidance: applyTableEditToRows('guidance', defaults.rows.guidance, 3, tableEdits['guidance'], values, caps),
    careSample: applyTableEditToRows('care-sample', defaults.rows.careSample, 3, tableEdits['care-sample'], values, caps),
    examRows: applyTableEditToRows('eval-exam', defaults.rows.examRows, 4, tableEdits['eval-exam'], values, caps),
  };

  for (const [id, overrideValue] of Object.entries(edits.overrides)) {
    const cap = caps[id];
    if (!cap) continue;
    if (cap === 'inline' && !isValidInlineValue(overrideValue)) {
      throw new AppError(ErrorCode.VALIDATION, { field: id });
    }
    values[id] = overrideValue;
  }

  return {
    schoolType: defaults.schoolType,
    kind: defaults.kind,
    hidden: [...edits.hidden],
    values,
    caps,
    rows,
    styles: edits.fieldStyles ?? {},
    customBlocks: edits.customBlocks ?? {},
    pageBreaksBefore: edits.pageBreaksBefore ?? {},
    layout: edits.layout ?? DEFAULT_DOCUMENT_LAYOUT,
  };
}
