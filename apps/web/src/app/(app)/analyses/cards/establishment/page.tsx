'use client';

import React from 'react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { CardPageShell } from '../CardPageShell';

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
        <div className="border-b border-border/80 pb-2">
          <h2 className="font-display text-lg font-bold text-foreground">
            {establishment.label || 'بطاقة المؤسسة'}
          </h2>
        </div>
        {renderParts(establishment.parts)}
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
