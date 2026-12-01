import {
  LEVELS_BY_SCHOOL_TYPE,
  Level,
  SchoolType,
  formatLevelAr,
  type SectorGroupView,
  type SectorLevelView,
} from '@oriachad/shared';
import { CELL, HEAD_ROW, NUM_CELL, TABLE, TOTAL_ROW } from './table';

interface StreamColumn {
  code: string;
  label: string;
}

interface LevelLayout {
  level: Level;
  /** Fixed stream rows of the official template; empty = one row for the whole level. */
  streams: readonly StreamColumn[];
}

const FIRST_YEAR_STREAMS: readonly StreamColumn[] = [
  { code: 'ST', label: 'ج م ع وتك' },
  { code: 'L', label: 'ج م آداب' },
];

const UPPER_STREAMS: readonly StreamColumn[] = [
  { code: 'SE', label: 'علوم تجريبية' },
  { code: 'LP', label: 'آداب وفلسفة' },
  { code: 'GE', label: 'تسيير واقتصاد' },
  { code: 'M', label: 'رياضيات' },
  { code: 'TM', label: 'تقني رياضي' },
];

const withoutStreams = (schoolType: SchoolType): readonly LevelLayout[] =>
  LEVELS_BY_SCHOOL_TYPE[schoolType].map((level) => ({ level, streams: [] }));

/** The official template's fixed rows, per school type. Data outside it is appended. */
export const SECTOR_LAYOUT: Record<SchoolType, readonly LevelLayout[]> = {
  [SchoolType.SECONDARY]: [
    { level: Level.AS1, streams: FIRST_YEAR_STREAMS },
    { level: Level.AS2, streams: UPPER_STREAMS },
    { level: Level.AS3, streams: UPPER_STREAMS },
  ],
  [SchoolType.MIDDLE]: withoutStreams(SchoolType.MIDDLE),
  [SchoolType.PRIMARY]: withoutStreams(SchoolType.PRIMARY),
};

const UNSPECIFIED = 'غير محدد';

type Counts = Omit<SectorGroupView, 'streamCode' | 'streamNameAr'>;

const COUNT_COLUMNS: ReadonlyArray<{ key: keyof Counts; label: string }> = [
  { key: 'girls', label: 'إناث' },
  { key: 'boys', label: 'ذكور' },
  { key: 'total', label: 'المجموع' },
  { key: 'repeatGirls', label: 'إناث' },
  { key: 'repeatBoys', label: 'ذكور' },
  { key: 'repeatTotal', label: 'المجموع' },
];

const ZERO: Counts = { girls: 0, boys: 0, total: 0, repeatGirls: 0, repeatBoys: 0, repeatTotal: 0 };

function sum(groups: readonly Counts[]): Counts {
  return groups.reduce<Counts>(
    (acc, g) => ({
      girls: acc.girls + g.girls,
      boys: acc.boys + g.boys,
      total: acc.total + g.total,
      repeatGirls: acc.repeatGirls + g.repeatGirls,
      repeatBoys: acc.repeatBoys + g.repeatBoys,
      repeatTotal: acc.repeatTotal + g.repeatTotal,
    }),
    ZERO,
  );
}

interface SectorRow {
  key: string;
  label: string;
  counts: Counts;
}

interface SectorLevelRows {
  key: string;
  label: string;
  rows: SectorRow[];
}

/** Fixed stream rows (0 when missing), then every data group the template does not list. */
function streamRows(streams: readonly StreamColumn[], groups: readonly SectorGroupView[]): SectorRow[] {
  const fixed = streams.map((s) => ({
    key: s.code,
    label: s.label,
    counts: groups.find((g) => g.streamCode === s.code) ?? ZERO,
  }));
  const fixedCodes = new Set(streams.map((s) => s.code));
  const extra = groups
    .filter((g) => g.streamCode === null || !fixedCodes.has(g.streamCode))
    .map((g) => ({
      key: g.streamCode ?? 'none',
      label: g.streamNameAr ?? g.streamCode ?? UNSPECIFIED,
      counts: g,
    }));
  return [...fixed, ...extra];
}

function buildSectorRows(schoolType: SchoolType, levels: readonly SectorLevelView[]): SectorLevelRows[] {
  const layout = SECTOR_LAYOUT[schoolType];
  const byStream = layout.some((l) => l.streams.length > 0);
  const rowsOf = (streams: readonly StreamColumn[], groups: readonly SectorGroupView[]): SectorRow[] =>
    byStream ? streamRows(streams, groups) : [{ key: 'all', label: '', counts: sum(groups) }];

  const fixed = layout.map(({ level, streams }) => ({
    key: level,
    label: formatLevelAr(level),
    rows: rowsOf(streams, levels.find((l) => l.levelCode === level)?.groups ?? []),
  }));
  const fixedLevels = new Set<string>(layout.map((l) => l.level));
  const extra = levels
    .filter((l) => l.levelCode === null || !fixedLevels.has(l.levelCode))
    .map((l) => ({ key: l.levelCode ?? 'none', label: l.levelNameAr, rows: rowsOf([], l.groups) }));
  return [...fixed, ...extra].filter((l) => l.rows.length > 0);
}

export function SectorStatsTable({ schoolType, levels }: { schoolType: SchoolType; levels: SectorLevelView[] }) {
  const byStream = SECTOR_LAYOUT[schoolType].some((l) => l.streams.length > 0);
  const rows = buildSectorRows(schoolType, levels);
  const total = sum(levels.flatMap((l) => l.groups));

  return (
    <table aria-label="إحصائيات قطاع التدخل" className={TABLE}>
      <thead>
        <tr className={HEAD_ROW}>
          <th rowSpan={2} className={CELL}>المستوى</th>
          {byStream && <th rowSpan={2} className={CELL}>الشعبة</th>}
          <th colSpan={3} className={CELL}>عدد التلاميذ</th>
          <th colSpan={3} className={CELL}>المعيدون</th>
        </tr>
        <tr className={HEAD_ROW}>
          {COUNT_COLUMNS.map((c) => (
            <th key={c.key} className={CELL}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.flatMap((level) =>
          level.rows.map((row, i) => (
            <tr key={`${level.key}-${row.key}`}>
              {i === 0 && (
                <th scope="row" rowSpan={level.rows.length} className={CELL}>{level.label}</th>
              )}
              {byStream && <th scope="row" className={`${CELL} font-normal`}>{row.label}</th>}
              {COUNT_COLUMNS.map((c) => (
                <td key={c.key} className={NUM_CELL}>{row.counts[c.key]}</td>
              ))}
            </tr>
          )),
        )}
        <tr className={TOTAL_ROW}>
          <th scope="row" colSpan={byStream ? 2 : 1} className={CELL}>المجموع</th>
          {COUNT_COLUMNS.map((c) => (
            <td key={c.key} className={NUM_CELL}>{total[c.key]}</td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}
