import { Level, SchoolType, formatLevelAr, type OfficialReportView } from '@oriachad/shared';
import { BlankItem, BlankLines, BlankRows } from './Blank';
import { CareLevelTable } from './CareLevelTable';
import { TableHead } from './TableHead';
import { CAPTION, CELL, ITEM_TITLE, NUM_CELL, TABLE } from './table';

const GENERAL_COLUMNS = ['الفئة', 'العدد', 'الموضوع', 'طبيعة التدخل', 'ملاحظات'] as const;

/** Only parent interviews are recorded in the app; the other rows are filled by hand. */
const GENERAL_GROUPS = [
  { key: 'teachers', label: 'أساتذة' },
  { key: 'administrators', label: 'إداريين' },
  { key: 'parents', label: 'أولياء' },
  { key: 'university', label: 'طلبة جامعيين' },
] as const;

const SAMPLE_COLUMNS = ['أنجز / لم ينجز', 'عدد التلاميذ', 'أهم المشاكل المسجلة'] as const;

const BLANK_ITEMS = [
  'متابعة التلاميذ المستدركين',
  'خلايا الإصغاء',
  'خلايا الإعلام والتوثيق',
  'الاستقصاء حول التكوين',
  'المؤسسات المزارة',
] as const;

type Care = OfficialReportView['care'];
type GeneralGroupKey = (typeof GENERAL_GROUPS)[number]['key'];

function GeneralInterviews({ parentInterviews }: { parentInterviews: number }) {
  const counts: Partial<Record<GeneralGroupKey, number>> = { parents: parentInterviews };
  return (
    <table className={TABLE}>
      <caption className={CAPTION}>المقابلات العامة</caption>
      <TableHead columns={GENERAL_COLUMNS} />
      <tbody>
        {GENERAL_GROUPS.map((g) => (
          <tr key={g.key}>
            <th scope="row" className={CELL}>{g.label}</th>
            <td className={NUM_CELL}>{counts[g.key] ?? ''}</td>
            <td className={CELL} />
            <td className={CELL} />
            <td className={CELL} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CareAxis({ care, schoolType }: { care: Care; schoolType: SchoolType }) {
  const newStudentsLevel = schoolType === SchoolType.SECONDARY ? Level.AS1 : Level.AM1;

  return (
    <div className="space-y-4">
      <CareLevelTable caption="المقابلات مع التلاميذ" counts={care.studentInterviews} schoolType={schoolType} />
      <GeneralInterviews parentInterviews={care.parentInterviews} />
      <CareLevelTable caption="متابعة التلاميذ" counts={care.followUps} schoolType={schoolType} />

      <table className={TABLE}>
        <caption className={CAPTION}>عينة التلاميذ الجدد ({formatLevelAr(newStudentsLevel)})</caption>
        <TableHead columns={SAMPLE_COLUMNS} />
        <tbody>
          <BlankRows rows={1} cols={SAMPLE_COLUMNS.length} />
        </tbody>
      </table>

      <div>
        <p className={ITEM_TITLE}>
          عينة التلاميذ المعيدين: العدد {care.repeaters.total}، منهم إناث {care.repeaters.girls}
        </p>
        <p>طبيعة التدخل:</p>
        <BlankLines lines={1} />
      </div>

      {BLANK_ITEMS.map((title) => (
        <BlankItem key={title} title={title} />
      ))}
    </div>
  );
}
