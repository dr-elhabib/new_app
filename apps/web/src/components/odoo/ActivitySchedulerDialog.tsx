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
import { Label } from '@/components/ui/label';
import {
  OdooBadgeSelect,
  type OdooBadgeSelectOption,
  OdooDate,
  OdooInput,
  OdooPriority,
} from '@/components/odoo/inputs';

export type ActivityType = 'interview' | 'parent_summon' | 'guidance_session' | 'psych_eval';

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  interview: 'مقابلة فردية',
  parent_summon: 'استدعاء ولي أمر',
  guidance_session: 'جلسة إرشاد وتوجيه',
  psych_eval: 'متابعة نفسية وسلوكية',
};

export const ACTIVITY_TYPE_OPTIONS: OdooBadgeSelectOption[] = [
  { value: 'interview', label: 'مقابلة فردية' },
  { value: 'parent_summon', label: 'استدعاء ولي أمر' },
  { value: 'guidance_session', label: 'جلسة إرشاد وتوجيه' },
  { value: 'psych_eval', label: 'متابعة نفسية وسلوكية' },
];

export interface ScheduledActivityPayload {
  type: ActivityType;
  typeLabel: string;
  dueDate: string;
  note: string;
  priority?: number;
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
  const [priority, setPriority] = useState<number>(1);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSchedule({
      type,
      typeLabel: ACTIVITY_TYPE_LABELS[type],
      dueDate,
      note,
      priority,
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
            <Label id="activity-type-label">نوع النشاط</Label>
            <div>
              <OdooBadgeSelect
                options={ACTIVITY_TYPE_OPTIONS}
                value={type}
                onChange={(val) => setType(val as ActivityType)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>الأولوية</Label>
            <div>
              <OdooPriority
                value={priority}
                onChange={setPriority}
                maxStars={3}
                label="الأولوية"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="activity-due-date">تاريخ الاستحقاق</Label>
            <OdooDate
              id="activity-due-date"
              value={dueDate}
              onChange={setDueDate}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="activity-note">الهدف أو الملاحظة</Label>
            <OdooInput
              id="activity-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onClear={() => setNote('')}
              placeholder="اكتب أهداف النشاط أو التعليمات الخاصة بالاستدعاء…"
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
