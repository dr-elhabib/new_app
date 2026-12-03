import {
  AlertCircle,
  ArrowDownRight,
  Award,
  Gauge,
  RotateCcw,
  Stethoscope,
  TrendingUp,
  Users,
} from 'lucide-react';
import { formatLevelAr, type TermAnalysisResult } from '@oriachad/shared';
import { ListPageKpiCard, ListPageKpiRow } from '@/components/list-page';
import { formatAverageAr, formatPercentAr } from '@/lib/dashboard-format';

/** The establishment (or selected level) at a glance; every rate shows the students it covers ("2 من 3"). */
export function SummaryTiles({
  result,
  levelFilter = 'ALL',
}: {
  result: TermAnalysisResult;
  levelFilter?: string;
}) {
  const e = result.establishment;
  const covered = `${e.withAverage} من ${e.headcount}`;
  const diagnosed = new Set(result.byDiagnosis.flatMap((d) => d.students.map((s) => s.studentId))).size;
  const isFiltered = levelFilter !== 'ALL';
  return (
    <ListPageKpiRow columns={4}>
      <ListPageKpiCard
        label="عدد التلاميذ"
        value={e.headcount}
        hint={
          isFiltered
            ? formatLevelAr(levelFilter)
            : `ذكور ${e.byGender.M.headcount} · إناث ${e.byGender.F.headcount}`
        }
        icon={<Users className="size-4" aria-hidden="true" />}
      />
      <ListPageKpiCard
        label={isFiltered ? `معدل ${formatLevelAr(levelFilter)}` : 'معدل المؤسسة'}
        value={formatAverageAr(e.average)}
        hint={covered}
        tone="sky"
        icon={<Gauge className="size-4" aria-hidden="true" />}
      />
      <ListPageKpiCard
        label="نسبة النجاح"
        value={e.passRate === null ? '—' : formatPercentAr(e.passRate)}
        hint={covered}
        tone="emerald"
        icon={<TrendingUp className="size-4" aria-hidden="true" />}
      />
      <ListPageKpiCard
        label="أقل من 10"
        value={e.below10Count}
        hint={covered}
        tone="rose"
        icon={<AlertCircle className="size-4" aria-hidden="true" />}
      />
      <ListPageKpiCard
        label="المعيدون"
        value={e.repeaters}
        tone="amber"
        icon={<RotateCcw className="size-4" aria-hidden="true" />}
      />
      <ListPageKpiCard
        label="أعلى معدل"
        value={formatAverageAr(e.highest)}
        tone="emerald"
        icon={<Award className="size-4" aria-hidden="true" />}
      />
      <ListPageKpiCard
        label="أدنى معدل"
        value={formatAverageAr(e.lowest)}
        tone="rose"
        icon={<ArrowDownRight className="size-4" aria-hidden="true" />}
      />
      <ListPageKpiCard
        label="المشخَّصون"
        value={diagnosed}
        tone="violet"
        icon={<Stethoscope className="size-4" aria-hidden="true" />}
      />
    </ListPageKpiRow>
  );
}
