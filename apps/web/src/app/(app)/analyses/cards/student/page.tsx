'use client';

import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { type AnalysisCardDataset, formatClassCodeAr } from '@oriachad/shared';
import { CardEntityPicker } from '@/components/analyses/cards/CardEntityPicker';
import { CardHeader } from '@/components/analyses/cards/CardHeader';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { Badge } from '@/components/ui/badge';
import { CardPageShell } from '../CardPageShell';

export default function StudentCardPage() {
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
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

    const classEntries = Object.entries(dataset.classes);
    const classOptions = classEntries.map(([id, entity]) => ({
      id: Number(id),
      label: formatClassCodeAr(entity.label),
    }));

    // Determine currently selected class (default to first class that has students, or first class in list)
    const availableClassesWithStudents = classEntries.filter(([cId]) =>
      studentEntries.some(([, s]) => s.classId === Number(cId)),
    );
    const fallbackClassId = Number(availableClassesWithStudents[0]?.[0] ?? classEntries[0]?.[0]);
    const currentClassId = selectedClassId ?? fallbackClassId;

    // Filter students belonging to the chosen class (or show all if class has no matches)
    const classStudents = studentEntries.filter(([, s]) => s.classId === currentClassId);
    const effectiveStudents = classStudents.length > 0 ? classStudents : studentEntries;

    // Students are already filtered to the chosen class, so the class tag would be redundant here.
    const studentOptions = effectiveStudents.map(([id, entity]) => ({
      id: Number(id),
      label: entity.label,
    }));

    const currentId =
      selectedStudentId && studentOptions.some((s) => s.id === selectedStudentId)
        ? selectedStudentId
        : Number(studentOptions[0]?.id);

    const currentStudent = dataset.students[currentId];

    const picker = (
      <CardEntityPicker
        label="القسم"
        options={classOptions}
        value={currentClassId}
        onChange={(val) => {
          const nextClassId = Number(val);
          setSelectedClassId(nextClassId);
          const firstInNextClass = studentEntries.find(([, s]) => s.classId === nextClassId);
          setSelectedStudentId(firstInNextClass ? Number(firstInNextClass[0]) : null);
        }}
        placeholder="اختر القسم..."
        secondaryPicker={{
          label: 'التلميذ',
          options: studentOptions,
          value: currentId,
          onChange: (val) => setSelectedStudentId(Number(val)),
          placeholder: 'اختر تلميذًا...',
        }}
      />
    );

    return (
      <div className="space-y-6">
        <CardHeader
          icon={GraduationCap}
          eyebrow="بطاقة التلميذ"
          title={currentStudent?.label ?? '—'}
          badges={
            currentStudent?.classLabel ? (
              <Badge variant="secondary">{formatClassCodeAr(currentStudent.classLabel)}</Badge>
            ) : undefined
          }
          controls={picker}
        />

        {currentStudent ? (
          renderParts(currentStudent.parts)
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
