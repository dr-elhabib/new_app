'use client';

import React, { useState } from 'react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { CardPageShell } from '../CardPageShell';

export default function LevelCardPage() {
  const [selectedLevelId, setSelectedLevelId] = useState<number | null>(null);

  const renderContent = (dataset: AnalysisCardDataset) => {
    const levelEntries = Object.entries(dataset.levels);
    if (levelEntries.length === 0) {
      return (
        <div className="py-12 text-center text-muted-foreground text-sm">
          لا توجد مستويات مسجلة في بطاقة التحليل.
        </div>
      );
    }

    const currentId = selectedLevelId ?? Number(levelEntries[0]?.[0]);
    const currentLevel = dataset.levels[currentId];

    const levelOptions = levelEntries.map(([id, entity]) => ({
      id: Number(id),
      label: entity.label,
    }));

    return (
      <div className="space-y-6">
        <CardEntityPicker
          label="المستوى"
          options={levelOptions}
          value={currentId}
          onChange={(val) => setSelectedLevelId(Number(val))}
          placeholder="اختر مستوى..."
        />

        {currentLevel ? (
          <div className="space-y-4">
            <div className="border-b border-border/80 pb-2">
              <h2 className="font-display text-lg font-bold text-foreground">
                بطاقة المستوى: {currentLevel.label}
              </h2>
            </div>
            {renderParts(currentLevel.parts)}
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground text-sm">
            يرجى اختيار مستوى لعرض بطاقته.
          </div>
        )}
      </div>
    );
  };

  return (
    <CardPageShell
      title="بطاقة المستوى"
      scope="levels"
      renderContent={renderContent}
    />
  );
}
