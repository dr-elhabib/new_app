import { SchoolType, type OfficialDatedItemView, type OfficialReportView } from '@oriachad/shared';
import { formatDayAr } from '@/lib/dashboard-format';
import { previousYearLabel } from '@/lib/report-period';
import { BlankItem, BlankLines, BlankRows } from './Blank';
import { TableHead } from './TableHead';
import { ITEM_TITLE, TABLE } from './table';

interface ExamLayout {
  title: string;
  columns: readonly string[];
}

/** The national exam analysed in §5; primary has none. */
const EXAMS: Partial<Record<SchoolType, ExamLayout>> = {
  [SchoolType.SECONDARY]: {
    title: 'تحليل نتائج شهادة البكالوريا',
    columns: ['الشعبة', 'عدد المترشحين', 'عدد الناجحين', 'نسبة النجاح'],
  },
  [SchoolType.MIDDLE]: {
    title: 'تحليل نتائج شهادة التعليم المتوسط',
    columns: ['القسم', 'عدد المترشحين', 'عدد الناجحين', 'نسبة النجاح'],
  },
};

function ExamBlock({ exam, yearLabel }: { exam: ExamLayout; yearLabel: string }) {
  return (
    <div>
      <p className={ITEM_TITLE}>{exam.title}</p>
      <p className="text-sm">دورة {previousYearLabel(yearLabel)}</p>
      <table className={TABLE}>
        <TableHead columns={exam.columns} />
        <tbody>
          <BlankRows cols={exam.columns.length} />
        </tbody>
      </table>
      <p className="mt-2">التعليق:</p>
      <BlankLines lines={3} />
    </div>
  );
}

/** A filled list followed by writing lines for what the app does not record. */
function DatedList({ title, items }: { title: string; items: OfficialDatedItemView[] }) {
  return (
    <div>
      <p className={ITEM_TITLE}>{title}</p>
      {items.length > 0 && (
        <ul className="list-disc ps-6">
          {/* Dated items carry no id; date + title + position is the most stable key available. */}
          {items.map((item, i) => (
            <li key={`${item.date}-${item.titleAr}-${i}`}>
              {formatDayAr(item.date)} — {item.titleAr}
            </li>
          ))}
        </ul>
      )}
      <BlankLines />
    </div>
  );
}

export function EvaluationAxis({
  evaluation,
  schoolType,
  yearLabel,
}: {
  evaluation: OfficialReportView['evaluation'];
  schoolType: SchoolType;
  yearLabel: string;
}) {
  const exam = EXAMS[schoolType];

  return (
    <div className="space-y-2">
      {exam && <ExamBlock exam={exam} yearLabel={yearLabel} />}
      <BlankItem title="المشاركة في عمليتي الدعم والاستدراك" />
      <DatedList title="نشاطات أخرى" items={evaluation.otherActivities} />
      <BlankItem title="أهم الظواهر" lines={3} />
      <BlankItem title="أساليبك العلاجية" lines={3} />
      <DatedList title="المجالس التي شاركت فيها" items={evaluation.councils} />
      <BlankItem title="المشاركة في بعض النشاطات" />
    </div>
  );
}
