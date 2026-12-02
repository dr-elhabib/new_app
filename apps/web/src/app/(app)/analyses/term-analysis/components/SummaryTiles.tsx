import type { TermAnalysisResult } from '@oriachad/shared';
import { ListPageKpiCard, ListPageKpiRow } from '@/components/list-page';
import { formatAverageAr, formatPercentAr } from '@/lib/dashboard-format';

/** The establishment at a glance; every rate shows the students it covers ("2 من 3"). */
export function SummaryTiles({ result }: { result: TermAnalysisResult }) {
  const e = result.establishment;
  const covered = `${e.withAverage} من ${e.headcount}`;
  const diagnosed = new Set(result.byDiagnosis.flatMap((d) => d.students.map((s) => s.studentId))).size;
  return (
    <ListPageKpiRow columns={4}>
      <ListPageKpiCard
        label="عدد التلاميذ"
        value={e.headcount}
        hint={`ذكور ${e.byGender.M.headcount} · إناث ${e.byGender.F.headcount}`}
      />
      <ListPageKpiCard label="معدل المؤسسة" value={formatAverageAr(e.average)} hint={covered} tone="sky" />
      <ListPageKpiCard
        label="نسبة النجاح"
        value={e.passRate === null ? '—' : formatPercentAr(e.passRate)}
        hint={covered}
        tone="emerald"
      />
      <ListPageKpiCard label="أقل من 10" value={e.below10Count} hint={covered} tone="rose" />
      <ListPageKpiCard label="المعيدون" value={e.repeaters} tone="amber" />
      <ListPageKpiCard label="أعلى معدل" value={formatAverageAr(e.highest)} />
      <ListPageKpiCard label="أدنى معدل" value={formatAverageAr(e.lowest)} />
      <ListPageKpiCard label="المشخَّصون" value={diagnosed} tone="violet" />
    </ListPageKpiRow>
  );
}
