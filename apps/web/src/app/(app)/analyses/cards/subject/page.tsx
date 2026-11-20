'use client';

import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { CardHeader } from '@/components/analyses/cards/CardHeader';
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

    const picker = (
      <CardEntityPicker
        label="المادة"
        options={subjectOptions}
        value={currentCode ?? null}
        onChange={(val) => setSelectedSubjectCode(String(val))}
        placeholder="اختر مادة..."
      />
    );

    return (
      <div className="space-y-6">
        <CardHeader
          icon={BookOpen}
          eyebrow="بطاقة المادة"
          title={currentSubject?.label ?? '—'}
          controls={picker}
        />

        {currentSubject ? (
          renderParts(currentSubject.parts)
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
