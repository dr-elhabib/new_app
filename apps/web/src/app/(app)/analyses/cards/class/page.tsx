'use client';

import React, { useState } from 'react';
import { Users } from 'lucide-react';
import { type AnalysisCardDataset, formatClassCodeAr } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { CardHeader } from '@/components/analyses/cards/CardHeader';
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
      label: formatClassCodeAr(entity.label),
    }));
    const currentIndex = classOptions.findIndex((c) => c.id === currentId);

    const picker = (
      <CardEntityPicker
        label="القسم"
        options={classOptions}
        value={currentId}
        onChange={(val) => setSelectedClassId(Number(val))}
        placeholder="اختر قسمًا..."
      />
    );

    return (
      <div className="space-y-6">
        <CardHeader
          icon={Users}
          eyebrow="بطاقة القسم"
          title={currentClass ? formatClassCodeAr(currentClass.label) : '—'}
          controls={picker}
          canPrev={currentIndex > 0}
          canNext={currentIndex >= 0 && currentIndex < classOptions.length - 1}
          onPrev={() => {
            if (currentIndex > 0) setSelectedClassId(classOptions[currentIndex - 1]!.id);
          }}
          onNext={() => {
            if (currentIndex >= 0 && currentIndex < classOptions.length - 1) {
              setSelectedClassId(classOptions[currentIndex + 1]!.id);
            }
          }}
        />

        {currentClass ? (
          renderParts(currentClass.parts)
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
