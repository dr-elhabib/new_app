'use client';

import React, { useState } from 'react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { CardPageShell } from '../CardPageShell';

export default function SubjectCardPage() {
  const [selectedSubjectCode, setSelectedSubjectCode] = useState<string | null>(null);

  const renderContent = (dataset: AnalysisCardDataset) => {
    const subjectEntries = Object.entries(dataset.subjects);
    if (subjectEntries.length === 0) {
      return (
        <div className="py-12 text-center text-muted-foreground text-sm">
          لا توجد مواد مسجلة في بطاقة التحليل.
        </div>
      );
    }

    const currentCode = selectedSubjectCode ?? subjectEntries[0]?.[0];
    const currentSubject = currentCode ? dataset.subjects[currentCode] : null;

    const subjectOptions = subjectEntries.map(([code, entity]) => ({
      id: code,
      label: entity.label,
    }));

    return (
      <div className="space-y-6">
        <CardEntityPicker
          label="المادة"
          options={subjectOptions}
          value={currentCode ?? null}
          onChange={(val) => setSelectedSubjectCode(String(val))}
          placeholder="اختر مادة..."
        />

        {currentSubject ? (
          <div className="space-y-4">
            <div className="border-b border-border/80 pb-2">
              <h2 className="font-display text-lg font-bold text-foreground">
                بطاقة المادة: {currentSubject.label}
              </h2>
            </div>
            {renderParts(currentSubject.parts)}
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground text-sm">
            يرجى اختيار مادة لعرض بطاقتها.
          </div>
        )}
      </div>
    );
  };

  return (
    <CardPageShell
      title="بطاقة المادة"
      scope="subjects"
      renderContent={renderContent}
    />
  );
}
