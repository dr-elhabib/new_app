import { SchoolType } from '../../domain/enums';
import type { PastSchoolingInput, PastSchoolingResult, ResolvedRule } from './calculate';

export interface StatColumnMetrics {
  code: string;
  labelAr: string;
  count: number;
  mean: number | null;
  max: number | null;
  min: number | null;
  above10Count: number;
  above10Pct: number;
  below10Count: number;
  below10Pct: number;
  b0_5Count: number;
  b0_5Pct: number;
  b5_10Count: number;
  b5_10Pct: number;
  b10_15Count: number;
  b10_15Pct: number;
  b15_20Count: number;
  b15_20Pct: number;
  stdDev: number | null;
}

export interface DiagnosticSummaryBlock {
  diagnosisName: string;
  manifestation: string;
  guidance: string;
  procedures: string;
}

export interface MatrixTableSection {
  titleAr: string;
  subtitleAr: string;
  studentCount: number;
  columns: StatColumnMetrics[];
  diagnostic: DiagnosticSummaryBlock;
}

export interface ClassMatrixTableSection extends MatrixTableSection {
  classId: number;
  classCode: string;
  levelCode: string;
  levelNameAr: string;
  streamCode: string | null;
  streamNameAr: string | null;
}

export interface LevelMatrixTableSection extends MatrixTableSection {
  levelCode: string;
  levelNameAr: string;
}

export interface StreamMatrixTableSection extends MatrixTableSection {
  streamCode: string;
  streamNameAr: string;
}

export interface SubjectDetailStats extends StatColumnMetrics {
  diagnostic: DiagnosticSummaryBlock;
}

export interface AdviserRecommendationItem {
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'INFO';
  categoryAr: string;
  titleAr: string;
  detailAr: string;
  actionAr: string;
}

export interface PastSchoolingReportSummary {
  totalStudents: number;
  withDataCount: number;
  noDataCount: number;
  overallMean: number | null;
  passRate: number;
  highestMark: number | null;
  lowestMark: number | null;
  stdDev: number | null;
  findingsCount: number;
  matchedStudentsCount: number;
  proposedGroupsCount: number;
}

export interface PastSchoolingReportView {
  schoolType: SchoolType;
  computedAt: string | null;
  summary: PastSchoolingReportSummary;
  /** Image 5: Establishment-wide general results across all subjects + Annual Average. */
  establishmentTable: MatrixTableSection;
  /** Image 3 (top, HIGH school only): Summary of all streams by Annual Average. */
  streamSummaryTable: MatrixTableSection | null;
  /** Image 3 (bottom, HIGH school only): Per-stream subject breakdown. */
  streamTables: StreamMatrixTableSection[];
  /** Image 2: Per-level subject breakdown (Middle & High). */
  levelTables: LevelMatrixTableSection[];
  /** Image 1: Per-class subject breakdown. */
  classTables: ClassMatrixTableSection[];
  /** Image 4: Per-subject Count & Percentage breakdown. */
  subjectDetails: SubjectDetailStats[];
  /** Adviser decision support & risk prioritization. */
  recommendations: AdviserRecommendationItem[];
  /** Full Past Schooling analysis findings, grouped diagnoses, and proposed groups. */
  result: PastSchoolingResult | null;
  /** Resolved names for students with no past-year marks. */
  noDataStudents: Array<{ id: number; nameAr: string; classCode: string }>;
}

export interface PastSchoolingReportClassMeta {
  id: number;
  code: string;
  level: string;
  levelNameAr: string;
  levelOrder: number;
  stream: string | null;
  streamNameAr: string | null;
}

export interface PastSchoolingReportInput {
  schoolType: SchoolType;
  computedAt: string | null;
  subjectNamesAr: Record<string, string>;
  classes: PastSchoolingReportClassMeta[];
  students: PastSchoolingInput['students'];
  result: PastSchoolingResult | null;
  resolvedRules?: ResolvedRule[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const pct = (part: number, total: number): number => (total === 0 ? 0 : round2((part / total) * 100));

function computeColumnMetrics(code: string, labelAr: string, values: number[]): StatColumnMetrics {
  const n = values.length;
  if (n === 0) {
    return {
      code,
      labelAr,
      count: 0,
      mean: null,
      max: null,
      min: null,
      above10Count: 0,
      above10Pct: 0,
      below10Count: 0,
      below10Pct: 0,
      b0_5Count: 0,
      b0_5Pct: 0,
      b5_10Count: 0,
      b5_10Pct: 0,
      b10_15Count: 0,
      b10_15Pct: 0,
      b15_20Count: 0,
      b15_20Pct: 0,
      stdDev: null,
    };
  }

  let sum = 0;
  let max = values[0]!;
  let min = values[0]!;
  let above10 = 0;
  let below10 = 0;
  let b0_5 = 0;
  let b5_10 = 0;
  let b10_15 = 0;
  let b15_20 = 0;

  for (const v of values) {
    sum += v;
    if (v > max) max = v;
    if (v < min) min = v;
    if (v >= 10) above10++;
    else below10++;

    if (v < 5) b0_5++;
    else if (v < 10) b5_10++;
    else if (v <= 15) b10_15++;
    else b15_20++;
  }

  const mean = sum / n;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;

  return {
    code,
    labelAr,
    count: n,
    mean: round2(mean),
    max: round2(max),
    min: round2(min),
    above10Count: above10,
    above10Pct: pct(above10, n),
    below10Count: below10,
    below10Pct: pct(below10, n),
    b0_5Count: b0_5,
    b0_5Pct: pct(b0_5, n),
    b5_10Count: b5_10,
    b5_10Pct: pct(b5_10, n),
    b10_15Count: b10_15,
    b10_15Pct: pct(b10_15, n),
    b15_20Count: b15_20,
    b15_20Pct: pct(b15_20, n),
    stdDev: round2(Math.sqrt(variance)),
  };
}

function studentAnnualAverage(marks: Record<string, number | null>): number | null {
  const vals = Object.values(marks).filter((v): v is number => v !== null && v !== undefined);
  if (vals.length === 0) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function extractSubjectOrder(
  students: PastSchoolingInput['students'],
  subjectNamesAr: Record<string, string>,
): Array<{ code: string; nameAr: string }> {
  const presentCodes = new Set<string>();
  for (const s of students) {
    for (const [code, val] of Object.entries(s.marks)) {
      if (val !== null && val !== undefined) presentCodes.add(code);
    }
  }
  const ordered: Array<{ code: string; nameAr: string }> = [];
  for (const [code, nameAr] of Object.entries(subjectNamesAr)) {
    if (presentCodes.has(code)) ordered.push({ code, nameAr });
  }
  for (const code of presentCodes) {
    if (!subjectNamesAr[code]) ordered.push({ code, nameAr: code });
  }
  return ordered;
}

function buildColumnsForGroup(
  groupStudents: PastSchoolingInput['students'],
  subjects: Array<{ code: string; nameAr: string }>,
): StatColumnMetrics[] {
  const cols: StatColumnMetrics[] = [];
  for (const subj of subjects) {
    const vals: number[] = [];
    for (const s of groupStudents) {
      const m = s.marks[subj.code];
      if (m !== null && m !== undefined) vals.push(m);
    }
    if (vals.length > 0) {
      cols.push(computeColumnMetrics(subj.code, subj.nameAr, vals));
    }
  }
  const annuals: number[] = [];
  for (const s of groupStudents) {
    const avg = studentAnnualAverage(s.marks);
    if (avg !== null) annuals.push(avg);
  }
  cols.push(computeColumnMetrics('ANNUAL', 'المعدل السنوي', annuals));
  return cols;
}

function emptyDiagnostic(): DiagnosticSummaryBlock {
  return {
    diagnosisName: 'لا يوجد تشخيص مسجل لهذا النطاق',
    manifestation: '—',
    guidance: 'متابعة بيداغوجية عادية ومراقبة النتائج الفصلية.',
    procedures: '—',
  };
}

function buildDiagnosticFromFindings(
  findings: NonNullable<PastSchoolingResult['findings']>,
): DiagnosticSummaryBlock {
  if (findings.length === 0) return emptyDiagnostic();
  const titles = [...new Set(findings.map((f) => f.diagnosis.titleAr))];
  const manifestations = [...new Set(findings.map((f) => f.whyAr))];
  const guidances = [
    ...new Set(
      findings.flatMap((f) => [
        ...f.diagnosis.directionSheds.map((d) => d.nameAr),
        ...f.diagnosis.supportCounselors.map((c) => c.nameAr),
      ]),
    ),
  ];
  const procedures = [
    ...new Set(
      findings.flatMap((f) => [
        ...f.diagnosis.requiredProcedures.map((p) => p.nameAr),
        ...f.diagnosis.supportStudents.map((s) => s.nameAr),
      ]),
    ),
  ];
  return {
    diagnosisName: titles.join(' • '),
    manifestation: manifestations.slice(0, 3).join(' | ') || '—',
    guidance: guidances.slice(0, 4).join(' • ') || '—',
    procedures: procedures.slice(0, 4).join(' • ') || '—',
  };
}

function buildRecommendations(
  schoolType: SchoolType,
  establishmentCols: StatColumnMetrics[],
  classTables: ClassMatrixTableSection[],
  streamSummaryTable: MatrixTableSection | null,
  result: PastSchoolingResult | null,
  noDataCount: number,
): AdviserRecommendationItem[] {
  const items: AdviserRecommendationItem[] = [];
  const subjectCols = establishmentCols.filter((c) => c.code !== 'ANNUAL' && c.count > 0);
  const annualCol = establishmentCols.find((c) => c.code === 'ANNUAL');

  if (annualCol && annualCol.mean !== null) {
    if (annualCol.above10Pct < 50) {
      items.push({
        priority: 'CRITICAL',
        categoryAr: 'المردود العام للمؤسسة',
        titleAr: `نسبة النجاح العامة دون العتبة (${annualCol.above10Pct}%)`,
        detailAr: `بلغ المعدل العام للمؤسسة ${annualCol.mean.toFixed(2)}/20 مع نسبة نجاح ${annualCol.above10Pct}% فقط.`,
        actionAr: 'برمجة مجلس تنسيق استعجالي مع الطاقم التربوي وتفعيل خلايا المعالجة البيداغوجية في المواد الأساسية.',
      });
    } else {
      items.push({
        priority: 'INFO',
        categoryAr: 'المردود العام للمؤسسة',
        titleAr: `المؤشر العام للمؤسسة مستقر (${annualCol.above10Pct}% نجاح)`,
        detailAr: `المعدل العام للمؤسسة ${annualCol.mean.toFixed(2)}/20، بانحراف معياري ${annualCol.stdDev?.toFixed(2) ?? '—'}.`,
        actionAr: 'مواصلة المرافقة الوقائية للتلاميذ في الفئة الحدية (من 05 إلى 10) للرفع من نسبة النجاح.',
      });
    }
  }

  // Weakest subjects
  const criticalSubjects = subjectCols
    .filter((s) => s.mean !== null && (s.mean < 10 || s.above10Pct < 50))
    .sort((a, b) => (a.mean ?? 20) - (b.mean ?? 20));
  if (criticalSubjects.length > 0) {
    const topWeak = criticalSubjects.slice(0, 3);
    items.push({
      priority: 'CRITICAL',
      categoryAr: 'المواد ذات الأولوية التدخلية',
      titleAr: `تعثر ملحوظ في: ${topWeak.map((s) => s.labelAr).join('، ')}`,
      detailAr: topWeak
        .map((s) => `${s.labelAr} (معدل ${s.mean?.toFixed(2)}، نجاح ${s.above10Pct}%)`)
        .join(' | '),
      actionAr: 'تنظيم حصص دعم واستدراك موجهة والتنسيق مع الأساتذة المنسقين لتشخيص صعوبات التعلم.',
    });
  }

  // High variance / polarization subjects
  const highVariance = subjectCols
    .filter((s) => s.stdDev !== null && s.stdDev >= 3.5)
    .sort((a, b) => (b.stdDev ?? 0) - (a.stdDev ?? 0));
  if (highVariance.length > 0) {
    const topVar = highVariance.slice(0, 2);
    items.push({
      priority: 'HIGH',
      categoryAr: 'التفاوت والفوارق الفردية',
      titleAr: `تشتت مرتفع في علامات: ${topVar.map((s) => s.labelAr).join('، ')}`,
      detailAr: topVar
        .map((s) => `${s.labelAr} (انحراف معياري ${s.stdDev?.toFixed(2)}، أدنى ${s.min} / أعلى ${s.max})`)
        .join(' | '),
      actionAr: 'اعتماد التفويج التربوي والبيداغوجيا الفارقية لتقليص الفجوة بين التلاميذ المتفوقين والمتعثرين.',
    });
  }

  // Priority classes
  const weakClasses = classTables
    .filter((c) => {
      const ann = c.columns.find((col) => col.code === 'ANNUAL');
      return ann && ann.mean !== null && (ann.mean < 10 || ann.above10Pct < 50);
    })
    .sort((a, b) => {
      const am = a.columns.find((col) => col.code === 'ANNUAL')?.mean ?? 20;
      const bm = b.columns.find((col) => col.code === 'ANNUAL')?.mean ?? 20;
      return am - bm;
    });
  if (weakClasses.length > 0) {
    items.push({
      priority: 'HIGH',
      categoryAr: 'الأقسام الأكثر حاجة للمرافقة',
      titleAr: `${weakClasses.length} قسم دون معدل 10 أو نسبة نجاح < 50%`,
      detailAr: weakClasses
        .slice(0, 4)
        .map((c) => {
          const ann = c.columns.find((col) => col.code === 'ANNUAL');
          return `${c.classCode} (معدل ${ann?.mean?.toFixed(2) ?? '—'}، نجاح ${ann?.above10Pct ?? 0}%)`;
        })
        .join(' | '),
      actionAr: 'برمجة مقابلات جماعية وحصص إعلامية/تحفيزية لهذه الأقسام بالتنسيق مع الأساتذة الرئيسيين.',
    });
  }

  // High school streams insight
  if (schoolType === SchoolType.SECONDARY && streamSummaryTable && streamSummaryTable.columns.length > 0) {
    const weakStreams = streamSummaryTable.columns.filter((c) => c.mean !== null && c.mean < 10);
    if (weakStreams.length > 0) {
      items.push({
        priority: 'HIGH',
        categoryAr: 'توجيه الشعب والتخصصات (ثانوي)',
        titleAr: `تخصصات تحتاج مرافقة توجيهية: ${weakStreams.map((s) => s.labelAr).join('، ')}`,
        detailAr: weakStreams
          .map((s) => `${s.labelAr} (معدل ${s.mean?.toFixed(2)}، نجاح ${s.above10Pct}%)`)
          .join(' | '),
        actionAr: 'مراجعة ملمح التوجيه المدرسي للتلاميذ ومرافقتهم في المواد المميزة للشعبة.',
      });
    }
  }

  // Multi-diagnosis students or proposed groups
  if (result && result.proposedGroups.length > 0) {
    const totalGrouped = new Set(result.proposedGroups.flatMap((g) => g.studentIds)).size;
    items.push({
      priority: 'MEDIUM',
      categoryAr: 'التكفل الفردي والأفواج المقترحة',
      titleAr: `${result.proposedGroups.length} أفواج إرشادية مقترحة (${totalGrouped} تلميذ)`,
      detailAr: result.proposedGroups.map((g) => `${g.nameAr} (${g.studentIds.length} تلميذ)`).join(' • '),
      actionAr: 'تفعيل الأفواج المقترحة من صفحة تحليل الماضي الدراسي وبرمجة المقابلات الفردية للحالات الحرجة.',
    });
  }

  if (noDataCount > 0) {
    items.push({
      priority: 'MEDIUM',
      categoryAr: 'اكتمال المعطيات',
      titleAr: `${noDataCount} تلميذ بدون علامات في السنة الماضية`,
      detailAr: 'تلاميذ وافدون أو غير مصنفين في قاعدة معطيات السنة الماضية؛ لم يُحتسبوا كعلامة صفر.',
      actionAr: 'استيراد كشوف نقاطهم أو إدراجهم في التشخيص الفردي عند توفر المعطيات.',
    });
  }

  return items;
}

export function buildPastSchoolingReport(input: PastSchoolingReportInput): PastSchoolingReportView {
  const subjects = extractSubjectOrder(input.students, input.subjectNamesAr);
  const classById = new Map(input.classes.map((c) => [c.id, c]));
  const findings = input.result?.findings ?? [];

  const withDataStudents = input.students.filter((s) =>
    Object.values(s.marks).some((v) => v !== null && v !== undefined),
  );
  const noDataIds = new Set(input.result?.noData.studentIds ?? []);
  const noDataStudents = input.students
    .filter((s) => noDataIds.has(s.id) || !Object.values(s.marks).some((v) => v !== null && v !== undefined))
    .map((s) => ({
      id: s.id,
      nameAr: s.nameAr,
      classCode: classById.get(s.classId)?.code ?? '—',
    }));

  // 1. Establishment-wide table (Image 5)
  const establishmentCols = buildColumnsForGroup(withDataStudents, subjects);
  const annualCol = establishmentCols.find((c) => c.code === 'ANNUAL');
  const establishmentTable: MatrixTableSection = {
    titleAr: 'النتائج العامة في الماضي الدراسي على مستوى المؤسسة',
    subtitleAr:
      input.schoolType === SchoolType.SECONDARY
        ? 'التعليم الثانوي — إجمالي التلاميذ المتمدرسين حسب المواد والمعدل السنوي'
        : 'التعليم المتوسط — إجمالي التلاميذ المتمدرسين حسب المواد والمعدل السنوي',
    studentCount: withDataStudents.length,
    columns: establishmentCols,
    diagnostic: buildDiagnosticFromFindings(findings),
  };

  // 2. Per-subject detailed stats (Image 4)
  const subjectDetails: SubjectDetailStats[] = establishmentCols
    .filter((c) => c.code !== 'ANNUAL')
    .map((col) => {
      const subjFindings = findings.filter(
        (f) => f.target.kind === 'SUBJECT' && String(f.target.id) === col.code,
      );
      return {
        ...col,
        diagnostic: buildDiagnosticFromFindings(subjFindings),
      };
    });

  // 3. Per-level tables (Image 2)
  const levelsGrouped = new Map<
    string,
    { levelNameAr: string; levelOrder: number; students: PastSchoolingInput['students'] }
  >();
  for (const s of withDataStudents) {
    const cls = classById.get(s.classId);
    if (!cls) continue;
    const entry = levelsGrouped.get(cls.level) ?? {
      levelNameAr: cls.levelNameAr,
      levelOrder: cls.levelOrder,
      students: [],
    };
    entry.students.push(s);
    levelsGrouped.set(cls.level, entry);
  }
  const levelTables: LevelMatrixTableSection[] = [...levelsGrouped.entries()]
    .sort(([, a], [, b]) => a.levelOrder - b.levelOrder)
    .map(([levelCode, group]) => {
      const levelFindings = findings.filter(
        (f) => f.target.kind === 'LEVEL' && String(f.target.id) === levelCode,
      );
      return {
        levelCode,
        levelNameAr: group.levelNameAr,
        titleAr: `النتائج العامة في الماضي الدراسي — المستوى: ${group.levelNameAr}`,
        subtitleAr: `${group.students.length} تلميذ`,
        studentCount: group.students.length,
        columns: buildColumnsForGroup(group.students, subjects),
        diagnostic: buildDiagnosticFromFindings(levelFindings),
      };
    });

  // 4. High School ONLY: Stream summary + per-stream breakdown (Image 3)
  let streamSummaryTable: MatrixTableSection | null = null;
  const streamTables: StreamMatrixTableSection[] = [];
  if (input.schoolType === SchoolType.SECONDARY) {
    const streamsGrouped = new Map<
      string,
      { streamNameAr: string; students: PastSchoolingInput['students'] }
    >();
    for (const s of withDataStudents) {
      const cls = classById.get(s.classId);
      if (!cls || !cls.stream) continue;
      const entry = streamsGrouped.get(cls.stream) ?? {
        streamNameAr: cls.streamNameAr ?? cls.stream,
        students: [],
      };
      entry.students.push(s);
      streamsGrouped.set(cls.stream, entry);
    }

    if (streamsGrouped.size > 0) {
      const streamAnnualCols: StatColumnMetrics[] = [];
      for (const [streamCode, group] of streamsGrouped) {
        const annuals = group.students
          .map((s) => studentAnnualAverage(s.marks))
          .filter((v): v is number => v !== null);
        streamAnnualCols.push(computeColumnMetrics(streamCode, group.streamNameAr, annuals));

        const streamFindings = findings.filter(
          (f) => f.target.kind === 'STREAM' && String(f.target.id) === streamCode,
        );
        streamTables.push({
          streamCode,
          streamNameAr: group.streamNameAr,
          titleAr: `النتائج العامة في الماضي الدراسي (ثانوي) — التخصص: ${group.streamNameAr}`,
          subtitleAr: `${group.students.length} تلميذ`,
          studentCount: group.students.length,
          columns: buildColumnsForGroup(group.students, subjects),
          diagnostic: buildDiagnosticFromFindings(streamFindings),
        });
      }

      const allStreamFindings = findings.filter((f) => f.target.kind === 'STREAM');
      streamSummaryTable = {
        titleAr: 'جدول إجمالي التخصصات في المؤسسة / حسب المعدل السنوي',
        subtitleAr: 'مقارنة الشعب والتخصصات في التعليم الثانوي',
        studentCount: withDataStudents.length,
        columns: streamAnnualCols,
        diagnostic: buildDiagnosticFromFindings(allStreamFindings),
      };
    }
  }

  // 5. Per-class tables (Image 1)
  const sortedClasses = [...input.classes].sort(
    (a, b) => a.levelOrder - b.levelOrder || a.code.localeCompare(b.code, 'ar'),
  );
  const classTables: ClassMatrixTableSection[] = sortedClasses
    .map((cls) => {
      const members = withDataStudents.filter((s) => s.classId === cls.id);
      if (members.length === 0) return null;
      const classFindings = findings.filter(
        (f) => f.target.kind === 'CLASS' && Number(f.target.id) === cls.id,
      );
      const streamPart = cls.streamNameAr ? ` — ${cls.streamNameAr}` : '';
      return {
        classId: cls.id,
        classCode: cls.code,
        levelCode: cls.level,
        levelNameAr: cls.levelNameAr,
        streamCode: cls.stream,
        streamNameAr: cls.streamNameAr,
        titleAr: `النتائج العامة في الماضي الدراسي لقسم: ${cls.code}`,
        subtitleAr: `${cls.levelNameAr}${streamPart} (${members.length} تلميذ)`,
        studentCount: members.length,
        columns: buildColumnsForGroup(members, subjects),
        diagnostic: buildDiagnosticFromFindings(classFindings),
      };
    })
    .filter((c): c is ClassMatrixTableSection => c !== null);

  const matchedStudentsCount = new Set(
    findings.filter((f) => f.target.kind === 'STUDENT').map((f) => f.target.id),
  ).size;

  const summary: PastSchoolingReportSummary = {
    totalStudents: input.students.length,
    withDataCount: withDataStudents.length,
    noDataCount: noDataStudents.length,
    overallMean: annualCol?.mean ?? null,
    passRate: annualCol?.above10Pct ?? 0,
    highestMark: annualCol?.max ?? null,
    lowestMark: annualCol?.min ?? null,
    stdDev: annualCol?.stdDev ?? null,
    findingsCount: findings.length,
    matchedStudentsCount,
    proposedGroupsCount: input.result?.proposedGroups.length ?? 0,
  };

  const recommendations = buildRecommendations(
    input.schoolType,
    establishmentCols,
    classTables,
    streamSummaryTable,
    input.result,
    noDataStudents.length,
  );

  return {
    schoolType: input.schoolType,
    computedAt: input.computedAt,
    summary,
    establishmentTable,
    streamSummaryTable,
    streamTables,
    levelTables,
    classTables,
    subjectDetails,
    recommendations,
    result: input.result,
    noDataStudents,
  };
}
