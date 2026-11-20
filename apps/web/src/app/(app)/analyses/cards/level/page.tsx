'use client';

import React, { useState } from 'react';
import { Layers } from 'lucide-react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { CardHeader } from '@/components/analyses/cards/CardHeader';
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

    const picker = (
      <CardEntityPicker
        label="المستوى"
        options={levelOptions}
        value={currentId}
        onChange={(val) => setSelectedLevelId(Number(val))}
        placeholder="اختر مستوى..."
      />
    );

    return (
      <div className="space-y-6">
        <CardHeader
          icon={Layers}
          eyebrow="بطاقة المستوى"
          title={currentLevel?.label ?? '—'}
          controls={picker}
        />

        {currentLevel ? (
          renderParts(currentLevel.parts)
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
