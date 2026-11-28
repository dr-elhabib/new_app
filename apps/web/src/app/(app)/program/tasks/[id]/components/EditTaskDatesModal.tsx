'use client';

import { useEffect, useState } from 'react';
import type { TaskView } from '@oriachad/shared';
import { FormModal } from '@/components/ui/form/form-modal';
import { programService } from '@/services/program.service';

export interface EditTaskDatesModalProps {
  open: boolean;
  onClose: () => void;
  task: TaskView;
  onSuccess: () => Promise<void> | void;
}

export function EditTaskDatesModal({ open, onClose, task, onSuccess }: EditTaskDatesModalProps) {
  const [plannedStart, setPlannedStart] = useState(task.plannedStart);
  const [plannedEnd, setPlannedEnd] = useState(task.plannedEnd);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPlannedStart(task.plannedStart);
    setPlannedEnd(task.plannedEnd);
    setError(null);
  }, [open, task.plannedStart, task.plannedEnd]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (plannedEnd < plannedStart) {
      setError('تاريخ النهاية يجب أن يكون بعد أو مساويًا لتاريخ البداية.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await programService.updateYearItem(task.id, { plannedStart, plannedEnd });
      await onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر تحديث الفترة المخططة.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      title="تعديل الفترة المخططة"
      submitLabel="حفظ الفترة"
      submitting={submitting}
      error={error}
      onSubmit={handleSubmit}
      size="sm"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="edit-task-start" className="block text-xs font-semibold text-foreground">
            تاريخ البداية <span className="text-destructive">*</span>
          </label>
          <input
            id="edit-task-start"
            type="date"
            required
            value={plannedStart}
            onChange={(e) => setPlannedStart(e.target.value)}
            className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="edit-task-end" className="block text-xs font-semibold text-foreground">
            تاريخ النهاية <span className="text-destructive">*</span>
          </label>
          <input
            id="edit-task-end"
            type="date"
            required
            value={plannedEnd}
            onChange={(e) => setPlannedEnd(e.target.value)}
            className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </div>
    </FormModal>
  );
}
