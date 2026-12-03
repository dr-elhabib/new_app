'use client';

import { useEffect, useState } from 'react';
import { FileKind, type TaskStepView, type TaskView, todayInAlgiers } from '@oriachad/shared';
import { FormModal } from '@/components/ui/form/form-modal';
import { filesService } from '@/services/files.service';
import { tasksService } from '@/services/tasks.service';

export interface CompleteStepModalProps {
  open: boolean;
  onClose: () => void;
  taskId: number;
  step: TaskStepView | null;
  onSuccess: (updated: TaskView) => void;
}

export function CompleteStepModal({
  open,
  onClose,
  taskId,
  step,
  onSuccess,
}: CompleteStepModalProps) {
  const [doneOn, setDoneOn] = useState(todayInAlgiers());
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDoneOn(todayInAlgiers());
    setNote('');
    setFile(null);
    setError(null);
  }, [open, step?.position]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!step) return;
    setSubmitting(true);
    setError(null);
    try {
      let attachmentFileId: number | null = null;
      if (file) {
        attachmentFileId = (await filesService.upload(file, FileKind.ATTACHMENT)).id;
      }
      const updated = await tasksService.completeStep(taskId, step.position, {
        doneOn,
        note: note.trim() || null,
        attachmentFileId,
      });
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر تأكيد إنجاز الخطوة.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      open={open && step !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      title={step ? `تأكيد إنجاز الخطوة #${step.position}` : 'تأكيد إنجاز الخطوة'}
      submitLabel="تأكيد الإنجاز"
      submitting={submitting}
      error={error}
      onSubmit={handleSubmit}
      size="md"
    >
      <div className="space-y-4">
        {step && <p className="text-xs font-medium text-foreground">{step.titleAr}</p>}

        <div className="space-y-1">
          <label htmlFor="step-done-on" className="block text-xs font-semibold text-foreground">
            تاريخ الإنجاز <span className="text-destructive">*</span>
          </label>
          <input
            id="step-done-on"
            type="date"
            required
            value={doneOn}
            onChange={(e) => setDoneOn(e.target.value)}
            className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="step-note" className="block text-xs font-semibold text-foreground">
            ملاحظة توضيحية (اختياري)
          </label>
          <textarea
            id="step-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="ملاحظات حول تنفيذ هذه الخطوة..."
            className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="step-file" className="block text-xs font-semibold text-foreground">
            مرفق أو وثيقة إثبات (اختياري)
          </label>
          <input
            id="step-file"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-muted-foreground file:me-2 file:py-1.5 file:px-3 file:rounded-md file:border file:border-input file:text-xs file:font-medium file:bg-muted hover:file:bg-muted/80 cursor-pointer"
          />
        </div>
      </div>
    </FormModal>
  );
}
