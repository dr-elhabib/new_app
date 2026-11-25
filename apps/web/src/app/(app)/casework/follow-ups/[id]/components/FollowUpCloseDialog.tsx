'use client';

import { useState } from 'react';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { Label } from '@/components/ui/label';

export interface FollowUpCloseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (payload: { status: 'RESOLVED' | 'REFERRED'; closeSummary: string }) => Promise<void>;
}

export function FollowUpCloseDialog({
  open,
  onOpenChange,
  onConfirm,
}: FollowUpCloseDialogProps) {
  const [status, setStatus] = useState<'RESOLVED' | 'REFERRED'>('RESOLVED');
  const [summary, setSummary] = useState('');

  const handleConfirm = async () => {
    await onConfirm({ status, closeSummary: summary });
    setSummary('');
    setStatus('RESOLVED');
  };

  return (
    <OdooConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="إغلاق المتابعة"
      description="حدد مآل المتابعة واكتب ملخص الإغلاق لتوثيق الإجراءات."
      confirmLabel="تأكيد الإغلاق"
      confirmDisabled={summary.trim().length < 10}
      onConfirm={handleConfirm}
    >
      <div className="space-y-4 pt-2">
        <div>
          <Label className="text-xs font-semibold">مآل الحالة</Label>
          <div className="flex gap-4 mt-2">
            <label className="flex items-center gap-1.5 text-sm cursor-pointer">
              <input
                type="radio"
                name="status"
                checked={status === 'RESOLVED'}
                onChange={() => setStatus('RESOLVED')}
                className="text-primary"
              />
              <span>حُلّت</span>
            </label>
            <label className="flex items-center gap-1.5 text-sm cursor-pointer">
              <input
                type="radio"
                name="status"
                checked={status === 'REFERRED'}
                onChange={() => setStatus('REFERRED')}
                className="text-primary"
              />
              <span>أحيلت</span>
            </label>
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="close-summary" className="text-xs font-semibold">
            ملخص الإغلاق (10 أحرف على الأقل)
          </Label>
          <textarea
            id="close-summary"
            required
            minLength={10}
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="block w-full rounded-md border border-input bg-background p-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            placeholder="أدخل ملخص الإجراءات والنتائج المحققة…"
          />
        </div>
      </div>
    </OdooConfirmDialog>
  );
}
