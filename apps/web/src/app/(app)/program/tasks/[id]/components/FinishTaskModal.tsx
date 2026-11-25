'use client';

import { useEffect, useState } from 'react';
import { type TaskView, todayInAlgiers } from '@oriachad/shared';
import { FormModal } from '@/components/ui/form/form-modal';
import { tasksService } from '@/services/tasks.service';

export interface FinishTaskModalProps {
  open: boolean;
  onClose: () => void;
  taskId: number;
  hasSteps: boolean;
  onSuccess: (updated: TaskView) => void;
}

export function FinishTaskModal({
  open,
  onClose,
  taskId,
  hasSteps,
  onSuccess,
}: FinishTaskModalProps) {
  const [doneOn, setDoneOn] = useState(todayInAlgiers());
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDoneOn(todayInAlgiers());
    setFeedback('');
    setError(null);
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSteps && !feedback.trim()) {
      setError('التقرير الختامي إلزامي لمهمة بلا خطوات.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const updated = await tasksService.complete(taskId, {
        doneOn,
        feedback: feedback.trim() || null,
      });
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر إنهاء المهمة.');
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
      title="إنهاء المهمة واعتمادها"
      submitLabel="تأكيد إنهاء المهمة"
      submitting={submitting}
      error={error}
      onSubmit={handleSubmit}
      size="md"
    >
      <div className="space-y-4">
        <div className="space-y-1">
          <label htmlFor="finish-done-on" className="block text-xs font-semibold text-foreground">
            تاريخ الإنجاز النهائي <span className="text-destructive">*</span>
          </label>
          <input
            id="finish-done-on"
            type="date"
            required
            value={doneOn}
            onChange={(e) => setDoneOn(e.target.value)}
            className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="finish-feedback" className="block text-xs font-semibold text-foreground">
            تقرير / ملاحظات ختامية {!hasSteps && '(إلزامية لمهمة بلا خطوات)'}{' '}
            {!hasSteps && <span className="text-destructive">*</span>}
          </label>
          <textarea
            id="finish-feedback"
            required={!hasSteps}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={4}
            placeholder="خلاصة إنجاز المهمة..."
            className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </div>
    </FormModal>
  );
}
