'use client';

import React, { useState } from 'react';
import { Network } from 'lucide-react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { CardHeader } from '@/components/analyses/cards/CardHeader';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { CardPageShell } from '../CardPageShell';

export default function StreamCardPage() {
  const [selectedStreamId, setSelectedStreamId] = useState<number | null>(null);

  const renderContent = (dataset: AnalysisCardDataset) => {
    const streamEntries = Object.entries(dataset.streams);
    if (streamEntries.length === 0) {
      return (
        <div className="py-12 text-center text-muted-foreground text-sm">
          لا توجد شعب مسجلة (التعليم الثانوي فقط).
        </div>
      );
    }

    const currentId = selectedStreamId ?? Number(streamEntries[0]?.[0]);
    const currentStream = dataset.streams[currentId];

    const streamOptions = streamEntries.map(([id, entity]) => ({
      id: Number(id),
      label: entity.label,
    }));

    const picker = (
      <CardEntityPicker
        label="الشعبة"
        options={streamOptions}
        value={currentId}
        onChange={(val) => setSelectedStreamId(Number(val))}
        placeholder="اختر شعبة..."
      />
    );

    return (
      <div className="space-y-6">
        <CardHeader
          icon={Network}
          eyebrow="بطاقة الشعبة"
          title={currentStream?.label ?? '—'}
          controls={picker}
        />

        {currentStream ? (
          renderParts(currentStream.parts)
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
      scope="streams"
      renderContent={renderContent}
    />
  );
}
