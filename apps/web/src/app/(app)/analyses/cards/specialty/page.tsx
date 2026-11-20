'use client';

import React, { useState } from 'react';
import { Network } from 'lucide-react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { CardHeader } from '@/components/analyses/cards/CardHeader';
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

    const picker = (
      <CardEntityPicker
        label="الشعبة"
        options={specialtyOptions}
        value={currentId}
        onChange={(val) => setSelectedSpecialtyId(Number(val))}
        placeholder="اختر شعبة..."
      />
    );

    return (
      <div className="space-y-6">
        <CardHeader
          icon={Network}
          eyebrow="بطاقة الشعبة"
          title={currentSpecialty?.label ?? '—'}
          controls={picker}
        />

        {currentSpecialty ? (
          renderParts(currentSpecialty.parts)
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
