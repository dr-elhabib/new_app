'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  type ProgramItemView,
  type SettableTaskStatus,
  settableTaskStatusEnum,
  type UpdateProgramItemInput,
} from '@oriachad/shared';
import { FormModal } from '@/components/ui/form/form-modal';
import { STATUS_LABELS } from './year-program-helpers';

export interface ProgramItemQuickModalProps {
  open: boolean;
  onClose: () => void;
  item: ProgramItemView | null;
  onSave: (id: number, input: UpdateProgramItemInput) => Promise<void>;
  onRemove?: (item: ProgramItemView) => void;
}

export function ProgramItemQuickModal({
  open,
  onClose,
  item,
  onSave,
  onRemove,
}: ProgramItemQuickModalProps) {
  const [plannedStart, setPlannedStart] = useState('');
  const [plannedEnd, setPlannedEnd] = useState('');
  const [status, setStatus] = useState<SettableTaskStatus>('PLANNED');
  const [statusReason, setStatusReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !item) return;
    setPlannedStart(item.plannedStart);
    setPlannedEnd(item.plannedEnd);
    const settable = settableTaskStatusEnum.options.find((s) => s === item.status);
    setStatus(settable ?? 'PLANNED');
    setStatusReason(item.statusReason ?? '');
    setError(null);
  }, [open, item]);

  const needsReason = status === 'CANCELLED' || status === 'NOT_COMPLETED';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    if (plannedEnd < plannedStart) {
      setError('تاريخ النهاية يجب أن يكون بعد أو مساويًا لتاريخ البداية.');
      return;
    }
    if (needsReason && !statusReason.trim()) {
      setError('يرجى إدخال سبب تغيير الحالة.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload: UpdateProgramItemInput = {
        plannedStart,
        plannedEnd,
        ...(item.status !== 'DONE'
          ? { status, statusReason: needsReason ? statusReason.trim() : null }
          : {}),
      };
      await onSave(item.id, payload);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ التعديلات.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      open={open && item !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      title={item?.titleAr ?? 'تعديل النشاط'}
      description="تعديل التوقيت المخطط أو الحالة، أو الانتقال لتنفيذ خطوات البطاقة."
      submitLabel="حفظ التغييرات"
      submitting={submitting}
      error={error}
      onSubmit={handleSubmit}
      size="md"
    >
      {item && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="quick-start" className="block text-xs font-semibold text-foreground">
                تاريخ البداية <span className="text-destructive">*</span>
              </label>
              <input
                id="quick-start"
                type="date"
                required
                value={plannedStart}
                onChange={(e) => setPlannedStart(e.target.value)}
                className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="quick-end" className="block text-xs font-semibold text-foreground">
                تاريخ النهاية <span className="text-destructive">*</span>
              </label>
              <input
                id="quick-end"
                type="date"
                required
                value={plannedEnd}
                onChange={(e) => setPlannedEnd(e.target.value)}
                className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>

          {item.status !== 'DONE' && (
            <div className="space-y-1">
              <label htmlFor="quick-status" className="block text-xs font-semibold text-foreground">
                الحالة
              </label>
              <select
                id="quick-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SettableTaskStatus)}
                className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {settableTaskStatusEnum.options.map((k) => (
                  <option key={k} value={k}>
                    {STATUS_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          )}

          {needsReason && (
            <div className="space-y-1">
              <label htmlFor="quick-reason" className="block text-xs font-semibold text-foreground">
                السبب <span className="text-destructive">*</span>
              </label>
              <textarea
                id="quick-reason"
                required
                rows={2}
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="اذكر سبب الإلغاء أو عدم الإكمال..."
                className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          )}

          <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              التقدم: {item.progress.done} / {item.progress.total} خطوات
            </span>
            <div className="flex items-center gap-3">
              {item.status !== 'DONE' && onRemove && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    onClose();
                    onRemove(item);
                  }}
                  className="font-semibold text-destructive hover:underline disabled:opacity-50"
                >
                  حذف من البرنامج السنوي
                </button>
              )}
              <Link
                href={`/program/tasks/${item.id}`}
                className="font-semibold text-blue-600 hover:underline"
              >
                فتح تفاصيل المهمة والخطوات ←
              </Link>
            </div>
          </div>
        </div>
      )}
    </FormModal>
  );
}
