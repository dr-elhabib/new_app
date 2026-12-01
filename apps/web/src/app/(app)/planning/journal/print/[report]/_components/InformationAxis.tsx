import type { OfficialReportView } from '@oriachad/shared';
import { formatDateRangeAr, formatDayAr, formatPercentAr } from '@/lib/dashboard-format';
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

/** Information tasks, then the information sessions logged in the journal. */
export function InformationAxis({ students, sessions }: OfficialReportView['information']) {
  const empty = students.length === 0 && sessions.length === 0;
  return (
    <div className="space-y-4">
      <table className={TABLE}>
        <caption className={CAPTION}>إعلام التلاميذ</caption>
        <TableHead columns={STUDENT_COLUMNS} />
        <tbody>
          {empty && <BlankRows cols={STUDENT_COLUMNS.length} />}
          {students.map((a, i) => (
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
          ))}
          {/* Sessions carry no id; date + title + position is the most stable key available. */}
          {sessions.map((s, i) => (
            <tr key={`${s.date}-${s.titleAr}-${i}`}>
              <td className={NUM_CELL}>{students.length + i + 1}</td>
              <td className={CELL}>{s.audienceAr ?? ''}</td>
              <td className={NUM_CELL} />
              <td className={NUM_CELL} />
              <td className={CELL}>{formatDayAr(s.date)}</td>
              <td className={CELL}>{s.titleAr}</td>
              <td className={CELL} />
              <td className={CELL} />
            </tr>
          ))}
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
