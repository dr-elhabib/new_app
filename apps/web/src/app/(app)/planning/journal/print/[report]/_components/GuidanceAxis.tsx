import type { OfficialActivityView } from '@oriachad/shared';
import { formatDateRangeAr } from '@/lib/dashboard-format';
import { BlankRows } from './Blank';
import { TableHead } from './TableHead';
import { CELL, TABLE } from './table';

const COLUMNS = ['النشاط', 'فترة الإنجاز', 'ملاحظات'] as const;

export function GuidanceAxis({ activities }: { activities: OfficialActivityView[] }) {
  return (
    <table aria-label="محور التوجيه المدرسي" className={TABLE}>
      <TableHead columns={COLUMNS} />
      <tbody>
        {activities.length === 0 ? (
          <BlankRows cols={COLUMNS.length} />
        ) : (
          activities.map((a) => (
            <tr key={a.programItemId}>
              <td className={CELL}>{a.titleAr}</td>
              <td className={CELL}>{formatDateRangeAr(a.plannedStart, a.plannedEnd)}</td>
              <td className={CELL}>{a.feedback ?? ''}</td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
