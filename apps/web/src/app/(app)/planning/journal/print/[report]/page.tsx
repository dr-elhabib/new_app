'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { isOfficialReportKind } from '@oriachad/shared';
import { EditableDocument } from '@/components/print/EditableDocument';
import { OFFICIAL_REPORT_TITLES } from '@/lib/report-period';
import { ActivityTally } from './_components/ActivityTally';
import { OfficialReport } from './_components/OfficialReport';
import { useReportLoad } from './_components/useReportLoad';

const DAILY_TITLE = 'التقرير اليومي للنشاطات';

/** Loads and prints one known report kind; the caller has already rejected unknown kinds. */
function LoadedReport({ kind, period }: { kind: string; period: string | null }) {
  const { data, error } = useReportLoad(kind, period);

  if (error) return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  if (!data) return <p className="p-12 text-center text-sm">جاري التحضير للطباعة…</p>;

  const { header, tally, official } = data;
  if (official && isOfficialReportKind(kind)) {
    return (
      <EditableDocument header={{ ...header, documentTitle: OFFICIAL_REPORT_TITLES[kind] }}>
        <OfficialReport report={official} header={header} tally={tally} />
      </EditableDocument>
    );
  }

  const { label, from, to } = tally.period;
  return (
    <EditableDocument header={{ ...header, documentTitle: `${DAILY_TITLE} — ${label} (${from} → ${to})` }}>
      <ActivityTally tally={tally} />
    </EditableDocument>
  );
}

function Report() {
  const { report } = useParams<{ report: string }>();
  const period = useSearchParams().get('period');

  if (report !== 'daily' && !isOfficialReportKind(report)) {
    return <p className="p-12 text-center text-sm">تقرير غير معروف.</p>;
  }
  return <LoadedReport kind={report} period={period} />;
}

export default function JournalReportPage() {
  return (
    <Suspense>
      <Report />
    </Suspense>
  );
}
