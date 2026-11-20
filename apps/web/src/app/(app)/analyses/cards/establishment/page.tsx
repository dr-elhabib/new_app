'use client';

import React from 'react';
import { Building2 } from 'lucide-react';
import type { AnalysisCardDataset, CardPart, PastSchoolingPartData } from '@oriachad/shared';
import { CardHeader } from '@/components/analyses/cards/CardHeader';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { CardPageShell } from '../CardPageShell';

/**
 * The establishment card aggregates every past-schooling finding (one per student),
 * so its diagnosis list repeats. Collapse it to one row per distinct diagnosis with a count.
 */
function collapsePastSchooling(part: CardPart): CardPart {
  if (part.key !== 'PAST_SCHOOLING') return part;
  const data = part.data as PastSchoolingPartData;
  const counts = new Map<string, number>();
  for (const f of data?.findings ?? []) {
    counts.set(f.diagnosisTitleAr, (counts.get(f.diagnosisTitleAr) ?? 0) + 1);
  }
  const summarized: PastSchoolingPartData = {
    findings: [...counts.entries()].map(([diagnosisTitleAr, count]) => ({
      diagnosisTitleAr,
      whyAr: `${count} حالة`,
    })),
    diagnosisCount: counts.size,
  };
  return { ...part, data: summarized };
}

export default function EstablishmentCardPage() {
  const renderContent = (dataset: AnalysisCardDataset) => {
    const establishment = dataset.establishment;
    if (!establishment) {
      return (
        <div className="py-12 text-center text-muted-foreground text-sm">
          لا توجد بيانات مسجلة لبطاقة المؤسسة.
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <CardHeader
          icon={Building2}
          eyebrow="بطاقة المؤسسة"
          title={establishment.label || 'المؤسسة'}
        />
        {renderParts(establishment.parts.map(collapsePastSchooling))}
      </div>
    );
  };

  return (
    <CardPageShell
      title="بطاقة المؤسسة"
      scope="establishment"
      renderContent={renderContent}
    />
  );
}
