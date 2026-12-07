'use client';

import {
  AlertCircle,
  ArrowLeftRight,
  ClipboardList,
  GitCompareArrows,
  HelpCircle,
  RotateCcw,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import type { ProgressiveOverview as OverviewType } from '@oriachad/shared';
import { ListPageKpiCard, ListPageKpiRow } from '@/components/list-page';

interface ProgressiveOverviewProps {
  overview: OverviewType | null;
}

/** KPI summary row for progressive orientation comparison between T1 and T2. */
export function ProgressiveOverview({ overview }: ProgressiveOverviewProps) {
  if (!overview) return null;

  return (
    <section aria-label="ملخص التطور">
      <ListPageKpiRow columns={4}>
        <ListPageKpiCard
          label="تلاميذ مقارنون"
          value={overview.compared}
          tone="sky"
          icon={<GitCompareArrows className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="وافدون"
          value={overview.arrivals}
          tone="emerald"
          icon={<UserPlus className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="مغادرون"
          value={overview.departures}
          tone="amber"
          icon={<UserMinus className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="تغيّر الاقتراح"
          value={overview.proposalChanged}
          tone="violet"
          icon={<ArrowLeftRight className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="إلى شعبة أخرى"
          value={overview.toOtherStream}
          tone="sky"
          icon={<AlertCircle className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="إلى بلا اقتراح"
          value={overview.toNoProposal}
          tone="rose"
          icon={<HelpCircle className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="إلى إعادة أو مغادرة"
          value={overview.toRepeatOrLeave}
          tone="rose"
          icon={<RotateCcw className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="تغييرات الرغبات"
          value={overview.wishChangeCount}
          tone="amber"
          icon={<ClipboardList className="size-4" aria-hidden="true" />}
        />
      </ListPageKpiRow>
    </section>
  );
}
