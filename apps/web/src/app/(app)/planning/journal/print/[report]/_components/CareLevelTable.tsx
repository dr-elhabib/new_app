import { LEVELS_BY_SCHOOL_TYPE, formatLevelAr, type CareLevelCountView, type SchoolType } from '@oriachad/shared';
import { TableHead } from './TableHead';
import { CAPTION, CELL, NUM_CELL, TABLE, TOTAL_ROW } from './table';

const COLUMNS = ['المستوى', 'العدد', 'الموضوع', 'طبيعة التدخل', 'ملاحظات'] as const;

interface LevelRow {
  key: string;
  label: string;
  count: number;
  topicsAr: string[];
}

/** The school type's fixed levels (0 when missing), then any other level in the data. */
function levelRows(schoolType: SchoolType, counts: readonly CareLevelCountView[]): LevelRow[] {
  const fixedLevels = LEVELS_BY_SCHOOL_TYPE[schoolType];
  const fixed = fixedLevels.map((level) => {
    const found = counts.find((c) => c.levelCode === level);
    return { key: level, label: formatLevelAr(level), count: found?.count ?? 0, topicsAr: found?.topicsAr ?? [] };
  });
  const known = new Set<string>(fixedLevels);
  const extra = counts
    .filter((c) => c.levelCode === null || !known.has(c.levelCode))
    .map((c) => ({ key: c.levelCode ?? 'none', label: c.levelNameAr, count: c.count, topicsAr: c.topicsAr }));
  return [...fixed, ...extra];
}

/** Per-level count table of §4 (interviews, follow-ups); intervention and notes are left blank. */
export function CareLevelTable({
  caption,
  counts,
  schoolType,
}: {
  caption: string;
  counts: CareLevelCountView[];
  schoolType: SchoolType;
}) {
  const total = counts.reduce((n, c) => n + c.count, 0);

  return (
    <table className={TABLE}>
      <caption className={CAPTION}>{caption}</caption>
      <TableHead columns={COLUMNS} />
      <tbody>
        {levelRows(schoolType, counts).map((row) => (
          <tr key={row.key}>
            <th scope="row" className={CELL}>{row.label}</th>
            <td className={NUM_CELL}>{row.count}</td>
            <td className={CELL}>{row.topicsAr.join('، ')}</td>
            <td className={CELL} />
            <td className={CELL} />
          </tr>
        ))}
        <tr className={TOTAL_ROW}>
          <th scope="row" className={CELL}>مج</th>
          <td className={NUM_CELL}>{total}</td>
          <td className={CELL} />
          <td className={CELL} />
          <td className={CELL} />
        </tr>
      </tbody>
    </table>
  );
}
