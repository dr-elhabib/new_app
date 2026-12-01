import type { OfficialActivityView } from '@oriachad/shared';
import { formatDateRangeAr, formatPercentAr } from '@/lib/dashboard-format';
import { BlankRows } from './Blank';
import { TableHead } from './TableHead';
import { CAPTION, CELL, NUM_CELL, TABLE } from './table';

const STUDENT_COLUMNS = [
  'الرقم',
  'المعنيون بالإعلام',
  'عدد الأفواج',
  'نسبة الإنجاز',
  'فترة الإنجاز',
  'مضمون الحصة',
  'الوسائل المستعملة',
  'ملاحظات',
] as const;

/** The app holds no teacher information sessions: this table is always filled by hand. */
const TEACHER_COLUMNS = [
  'الرقم',
  'المعنيون بالإعلام',
  'فترة الإنجاز',
  'مضمون الحصة',
  'الوسائل المستعملة',
  'ملاحظات',
] as const;

export function InformationAxis({ students }: { students: OfficialActivityView[] }) {
  return (
    <div className="space-y-4">
      <table className={TABLE}>
        <caption className={CAPTION}>إعلام التلاميذ</caption>
        <TableHead columns={STUDENT_COLUMNS} />
        <tbody>
          {students.length === 0 ? (
            <BlankRows cols={STUDENT_COLUMNS.length} />
          ) : (
            students.map((a, i) => (
              <tr key={a.programItemId}>
                <td className={NUM_CELL}>{i + 1}</td>
                <td className={CELL}>{a.audienceAr}</td>
                <td className={NUM_CELL}>{a.classCount}</td>
                <td className={NUM_CELL}>{formatPercentAr(a.progressPct)}</td>
                <td className={CELL}>{formatDateRangeAr(a.plannedStart, a.plannedEnd)}</td>
                <td className={CELL}>{a.titleAr}</td>
                <td className={CELL} />
                <td className={CELL}>{a.feedback ?? ''}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <table className={TABLE}>
        <caption className={CAPTION}>إعلام الأساتذة</caption>
        <TableHead columns={TEACHER_COLUMNS} />
        <tbody>
          <BlankRows cols={TEACHER_COLUMNS.length} />
        </tbody>
      </table>
    </div>
  );
}
