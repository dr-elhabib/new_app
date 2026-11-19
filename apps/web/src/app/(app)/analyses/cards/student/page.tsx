'use client';

import React, { useState } from 'react';
import type { AnalysisCardDataset } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { CardPageShell } from '../CardPageShell';

export default function StudentCardPage() {
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);

  const renderContent = (dataset: AnalysisCardDataset) => {
    const studentEntries = Object.entries(dataset.students);
    if (studentEntries.length === 0) {
      return (
        <div className="py-12 text-center text-muted-foreground text-sm">
          لا يوجد تلاميذ مسجلون في بطاقة التحليل.
        </div>
      );
    }

    const currentId = selectedStudentId ?? Number(studentEntries[0]?.[0]);
    const currentStudent = dataset.students[currentId];

    const studentOptions = studentEntries.map(([id, entity]) => ({
      id: Number(id),
      label: entity.label,
    }));

    return (
      <div className="space-y-6">
        <CardEntityPicker
          label="التلميذ"
          options={studentOptions}
          value={currentId}
          onChange={(val) => setSelectedStudentId(Number(val))}
          placeholder="اختر تلميذًا..."
        />

        {currentStudent ? (
          <div className="space-y-4">
            <div className="border-b border-border/80 pb-2">
              <h2 className="font-display text-lg font-bold text-foreground">
                بطاقة التلميذ: {currentStudent.label}
              </h2>
            </div>
            {renderParts(currentStudent.parts)}
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground text-sm">
            يرجى اختيار تلميذ لعرض بطاقته.
          </div>
        )}
      </div>
    );
  };

  return (
    <CardPageShell
      title="بطاقة التلميذ"
      scope="students"
      renderContent={renderContent}
    />
  );
}
