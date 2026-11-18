'use client';

import React, { useState } from 'react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { CardPageShell } from '../CardPageShell';

export default function SpecialtyCardPage() {
  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<number | null>(null);

  const renderContent = (dataset: AnalysisCardDataset) => {
    const specialtyEntries = Object.entries(dataset.specialties);
    if (specialtyEntries.length === 0) {
      return (
        <div className="py-12 text-center text-muted-foreground text-sm">
          لا توجد شعب مسجلة (التعليم الثانوي فقط).
        </div>
      );
    }

    const currentId = selectedSpecialtyId ?? Number(specialtyEntries[0]?.[0]);
    const currentSpecialty = dataset.specialties[currentId];

    const specialtyOptions = specialtyEntries.map(([id, entity]) => ({
      id: Number(id),
      label: entity.label,
    }));

    return (
      <div className="space-y-6">
        <CardEntityPicker
          label="الشعبة"
          options={specialtyOptions}
          value={currentId}
          onChange={(val) => setSelectedSpecialtyId(Number(val))}
          placeholder="اختر شعبة..."
        />

        {currentSpecialty ? (
          <div className="space-y-4">
            <div className="border-b border-border/80 pb-2">
              <h2 className="font-display text-lg font-bold text-foreground">
                بطاقة الشعبة: {currentSpecialty.label}
              </h2>
            </div>
            {renderParts(currentSpecialty.parts)}
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground text-sm">
            يرجى اختيار شعبة لعرض بطاقتها.
          </div>
        )}
      </div>
    );
  };

  return (
    <CardPageShell
      title="بطاقة الشعبة"
      scope="specialties"
      renderContent={renderContent}
    />
  );
}
