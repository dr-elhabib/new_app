import type { ReactNode } from 'react';
import {
  todayInAlgiers,
  type JournalReport,
  type OfficialReportKind,
  type OfficialReportView,
  type PrintHeader,
} from '@oriachad/shared';
import { DocumentBlock } from '@/components/print/EditableDocument';
import { formatDayAr } from '@/lib/dashboard-format';
import { formatReportPeriodAr } from '@/lib/report-period';
import { ActivityTally } from './ActivityTally';
import { CareAxis } from './CareAxis';
import { EvaluationAxis } from './EvaluationAxis';
import { GuidanceAxis } from './GuidanceAxis';
import { InformationAxis } from './InformationAxis';
import { SectorStatsTable } from './SectorStatsTable';

const SIGNATORIES = ['مدير المؤسسة', 'مستشار التوجيه'] as const;

function Signatures() {
  return (
    <div className="mt-10 grid grid-cols-2 gap-8 text-center">
      {SIGNATORIES.map((s) => (
        <div key={s}>
          <p className="font-semibold">{s}</p>
          <div className="h-20" />
        </div>
      ))}
    </div>
  );
}

/** The report title itself is `EditableDocument`'s `documentTitle`, so the cover does not repeat it. */
function Cover({ periodAr }: { periodAr: string }) {
  return (
    <section className="space-y-8 py-8 text-center">
      <p className="text-start">مركز التوجيه المدرسي والمهني: ....................................</p>
      <p className="text-lg font-semibold">{periodAr}</p>
      <Signatures />
    </section>
  );
}

/** Template wording: «تقرير نشاطات لشهر "نوفمبر 2026"», «تقرير نشاطات الفصل الأول», «تقرير نشاطات السنة الدراسية …». */
function subHeaderTitle(kind: OfficialReportKind, periodAr: string): string {
  return kind === 'monthly' ? `تقرير نشاطات لشهر "${periodAr}"` : `تقرير نشاطات ${periodAr}`;
}

interface Section {
  key: string;
  heading: string;
  body: ReactNode;
}

function sections(report: OfficialReportView, yearLabel: string): Section[] {
  return [
    {
      key: 'sector',
      heading: 'إحصائيات قطاع التدخل',
      body: <SectorStatsTable schoolType={report.schoolType} levels={report.sector.levels} />,
    },
    {
      key: 'information',
      heading: 'محور الإعلام',
      body: <InformationAxis students={report.information.students} />,
    },
    {
      key: 'guidance',
      heading: 'محور التوجيه المدرسي',
      body: <GuidanceAxis activities={report.guidance} />,
    },
    {
      key: 'care',
      heading: 'محور التكفل النفسي والمتابعة النفسية',
      body: <CareAxis care={report.care} schoolType={report.schoolType} />,
    },
    {
      key: 'evaluation',
      heading: 'محور التقويم',
      body: (
        <EvaluationAxis evaluation={report.evaluation} schoolType={report.schoolType} yearLabel={yearLabel} />
      ),
    },
  ];
}

/**
 * The guidance centre's official activity report (monthly / term / annual), pre-filled with what
 * the app holds; everything else prints blank for the adviser to complete. Rendered inside
 * `EditableDocument`, which supplies the ministry header.
 */
export function OfficialReport({
  report,
  header,
  tally,
}: {
  report: OfficialReportView;
  header: PrintHeader;
  tally: JournalReport;
}) {
  const periodAr = formatReportPeriodAr(report.kind, report.period.label);

  return (
    <>
      <DocumentBlock label="الغلاف">
        <Cover periodAr={periodAr} />
      </DocumentBlock>

      <div className="break-before-page space-y-6">
        <div className="space-y-1 text-sm font-semibold">
          <div className="flex flex-wrap justify-between gap-2">
            <span>{header.establishmentName}</span>
            <span>مستشار(ة) التوجيه: {report.adviserName}</span>
          </div>
          <p className="text-center text-base font-bold">{subHeaderTitle(report.kind, periodAr)}</p>
        </div>

        {sections(report, header.schoolYearLabel).map((s, i) => (
          <DocumentBlock key={s.key} label={s.heading}>
            <section>
              <h2 className="mb-2 font-bold">
                {i + 1}) {s.heading}
              </h2>
              {s.body}
            </section>
          </DocumentBlock>
        ))}

        <DocumentBlock label="التوقيعات">
          <p className="mt-8 text-end">
            {header.wilaya} في: {formatDayAr(todayInAlgiers())}
          </p>
          <Signatures />
        </DocumentBlock>
      </div>

      <div className="break-before-page">
        <ActivityTally tally={tally} />
      </div>
    </>
  );
}
