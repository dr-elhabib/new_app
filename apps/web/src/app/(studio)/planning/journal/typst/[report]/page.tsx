'use client';

import { Suspense, useCallback } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { isOfficialReportKind, type OfficialReportKind, type DocumentEdits } from '@oriachad/shared';
import {
  DocumentStudio,
  type DocumentSectionDef,
  type DocumentTableDef,
} from '@/components/document-studio/DocumentStudio';
import { formatReportPeriodAr, OFFICIAL_REPORT_TITLES } from '@/lib/report-period';
import { useSession } from '@/lib/session';
import { typstReportService } from '@/services/typst-report.service';

const OFFICIAL_SECTIONS: readonly DocumentSectionDef[] = [
  { id: 'cover', label: 'الغلاف', anchorFieldId: 'cover.title' },
  { id: 'sector', label: 'إحصائيات قطاع التدخل', anchorFieldId: 'axis1.heading' },
  { id: 'information', label: 'محور الإعلام', anchorFieldId: 'axis2.heading' },
  { id: 'guidance', label: 'محور التوجيه المدرسي', anchorFieldId: 'axis3.heading' },
  { id: 'care', label: 'محور التكفل النفسي', anchorFieldId: 'axis4.heading' },
  { id: 'evaluation', label: 'محور التقويم', anchorFieldId: 'axis5.heading' },
  { id: 'free-text', label: 'ملاحظات واقتراحات', anchorFieldId: 'free.heading' },
  { id: 'signatures', label: 'التوقيعات', anchorFieldId: 'sign.place' },
  { id: 'tally', label: 'حصيلة النشاطات حسب النوع', anchorFieldId: 'tally.heading' },
];

const OFFICIAL_TABLES: readonly DocumentTableDef[] = [
  { id: 'sector', label: 'جدول قطاع التدخل', cols: 8 },
  { id: 'info-students', label: 'جدول إعلام التلاميذ', cols: 8 },
  { id: 'info-teachers', label: 'جدول إعلام الأساتذة', cols: 6 },
  { id: 'guidance', label: 'جدول التوجيه المدرسي', cols: 3 },
  { id: 'care-sample', label: 'جدول عينة التلاميذ الجدد', cols: 3 },
];

const NARRATIVE_SECTIONS = ['information', 'guidance', 'care', 'evaluation', 'free-text'] as const;

function OfficialDocumentStudio({ kind, period }: { kind: OfficialReportKind; period?: string }) {
  const { session } = useSession();
  const renderView = useCallback(
    (edits: DocumentEdits, signal?: AbortSignal) =>
      typstReportService.render(kind, { ...(period ? { period } : {}), edits }, signal),
    [kind, period],
  );

  const exportPdf = useCallback(
    (edits: DocumentEdits) => typstReportService.pdf(kind, { ...(period ? { period } : {}), edits }),
    [kind, period],
  );

  const subtitleParts = ['استوديو المستندات', 'معاينة تفاعلية قابلة للتحرير المباشر'];
  if (period) subtitleParts.push(formatReportPeriodAr(kind, period));

  return (
    <DocumentStudio
      title={OFFICIAL_REPORT_TITLES[kind]}
      subtitle={subtitleParts.join(' • ')}
      backHref="/planning/journal"
      backLabel="العودة للتقارير"
      documentKey={`${kind}:${period ?? ''}`}
      userId={session?.user.id ?? null}
      sections={OFFICIAL_SECTIONS}
      editableTables={OFFICIAL_TABLES}
      narrativeSections={NARRATIVE_SECTIONS}
      pdfFilename={`official-report-${kind}.pdf`}
      renderView={renderView}
      exportPdf={exportPdf}
    />
  );
}

function ReportRoute() {
  const { report } = useParams<{ report: string }>();
  const period = useSearchParams().get('period') ?? undefined;

  if (!isOfficialReportKind(report)) {
    return <p className="p-12 text-center text-sm">تقرير غير معروف.</p>;
  }

  return <OfficialDocumentStudio kind={report} period={period} />;
}

export default function TypstReportPage() {
  return (
    <Suspense>
      <ReportRoute />
    </Suspense>
  );
}
