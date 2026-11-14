'use client';

import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type ActivityType = 'interview' | 'parent_summon' | 'guidance_session' | 'psych_eval';

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  interview: 'مقابلة فردية',
  parent_summon: 'استدعاء ولي أمر',
  guidance_session: 'جلسة إرشاد وتوجيه',
  psych_eval: 'متابعة نفسية وسلوكية',
};

export interface ScheduledActivityPayload {
  type: ActivityType;
  typeLabel: string;
  dueDate: string;
  note: string;
}

export interface ActivitySchedulerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSchedule: (activity: ScheduledActivityPayload) => void;
}

export function ActivitySchedulerDialog({
  open,
  onOpenChange,
  onSchedule,
}: ActivitySchedulerDialogProps) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultDateStr = tomorrow.toISOString().slice(0, 10);

  const [type, setType] = useState<ActivityType>('interview');
  const [dueDate, setDueDate] = useState(defaultDateStr);
  const [note, setNote] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSchedule({
      type,
      typeLabel: ACTIVITY_TYPE_LABELS[type],
      dueDate,
      note,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>جدولة نشاط جديد</DialogTitle>
          <DialogDescription>
            حدد نوع النشاط وتاريخ الاستحقاق لتسجيله في خطة المتابعة والتذكير.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="activity-type">نوع النشاط</Label>
            <select
              id="activity-type"
              value={type}
              onChange={(e) => setType(e.target.value as ActivityType)}
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {Object.entries(ACTIVITY_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k as ActivityType}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="activity-due-date">تاريخ الاستحقاق</Label>
            <Input
              id="activity-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
              className="tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="activity-note">الهدف أو الملاحظة</Label>
            <textarea
              id="activity-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="اكتب أهداف النشاط أو التعليمات الخاصة بالاستدعاء…"
              className="w-full rounded-md border border-input bg-card p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              إلغاء
            </Button>
            <Button type="submit">
              تأكيد الجدولة
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
