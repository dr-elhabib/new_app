'use client';

import React, { useState } from 'react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { CardPageShell } from '../CardPageShell';

export default function ClassCardPage() {
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  const renderContent = (dataset: AnalysisCardDataset) => {
    const classEntries = Object.entries(dataset.classes);
    if (classEntries.length === 0) {
      return (
        <div className="py-12 text-center text-muted-foreground text-sm">
          لا توجد أقسام مسجلة في بطاقة التحليل.
        </div>
      );
    }

    const currentId = selectedClassId ?? Number(classEntries[0]?.[0]);
    const currentClass = dataset.classes[currentId];

    const classOptions = classEntries.map(([id, entity]) => ({
      id: Number(id),
      label: entity.label,
    }));

    return (
      <div className="space-y-6">
        <CardEntityPicker
          label="القسم"
          options={classOptions}
          value={currentId}
          onChange={(val) => setSelectedClassId(Number(val))}
          placeholder="اختر قسمًا..."
        />

        {currentClass ? (
          <div className="space-y-4">
            <div className="border-b border-border/80 pb-2">
              <h2 className="font-display text-lg font-bold text-foreground">
                بطاقة القسم: {currentClass.label}
              </h2>
            </div>
            {renderParts(currentClass.parts)}
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground text-sm">
            يرجى اختيار قسم لعرض بطاقته.
          </div>
        )}
      </div>
    );
  };

  return (
    <CardPageShell
      title="بطاقة القسم"
      scope="classes"
      renderContent={renderContent}
    />
  );
}
