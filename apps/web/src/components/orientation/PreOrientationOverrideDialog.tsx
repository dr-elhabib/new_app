'use client';

import { useEffect, useId, useState } from 'react';
import {
  type OrientationOverridePhase,
  OVERRIDE_PHASE_AR,
  type PreOrientationOption,
  type StudentOrientationRow,
} from '@oriachad/shared';
import { OdooSelection } from '@/components/odoo/inputs/OdooSelection';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface OverrideSubmit {
  studentId: number;
  phase: OrientationOverridePhase;
  optionId: number | null;
  reasonAr: string;
}

const PHASES: OrientationOverridePhase[] = ['PROPOSAL', 'PLACEMENT', 'STATUS'];
const PHASE_HELP_AR: Record<OrientationOverridePhase, string> = {
  PROPOSAL: 'يُعدّ الاقتراح أول رغبة محققة للتلميذ ويتنافس على المقاعد حسب الأولوية.',
  PLACEMENT: 'يثبّت التلميذ مباشرة في الشعبة المختارة خارج حساب المقاعد.',
  STATUS: 'يُخرج تلميذًا من «إعادة متوقعة» أو «مغادرة متوقعة» ويعامله كمترشح.',
};

/**
 * Self-contained dialog for one adviser override on a student. The reason is required;
 * an option may be outside the student's wishes (the minutes mark it «خارج الرغبات»).
 */
export function PreOrientationOverrideDialog({
  open,
  onOpenChange,
  student,
  options,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: StudentOrientationRow | null;
  options: PreOrientationOption[];
  onSave: (input: OverrideSubmit) => Promise<void>;
}) {
  const reasonId = useId();
  const [phase, setPhase] = useState<OrientationOverridePhase>('PROPOSAL');
  const [optionId, setOptionId] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPhase('PROPOSAL');
    setOptionId('');
    setReason('');
    setError(null);
  }, [open, student?.studentId]);

  if (!student) return null;
  const allowed = options.filter(
    (o) => o.levelCode === student.levelCode && (o.sourceStreamCode ?? null) === (student.sourceStreamCode ?? null),
  );
  const choices = phase === 'PLACEMENT' ? allowed.filter((o) => o.type === 'STREAM') : allowed;
  const needsOption = phase !== 'STATUS';
  const canSave = reason.trim().length > 0 && (!needsOption || optionId !== '') && !saving;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave({
        studentId: student.studentId,
        phase,
        optionId: needsOption ? Number(optionId) : null,
        reasonAr: reason.trim(),
      });
      onOpenChange(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ التعديل.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pe-6 text-base">تعديل: {student.nameAr}</DialogTitle>
          <DialogDescription className="text-xs">{PHASE_HELP_AR[phase]}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          {error && (
            <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 p-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <OdooSelection
            aria-label="نوع التعديل"
            value={phase}
            onChange={(v) => {
              setPhase(v as OrientationOverridePhase);
              setOptionId('');
            }}
            placeholder=""
            disabled={saving}
            options={PHASES.map((p) => ({ value: p, label: OVERRIDE_PHASE_AR[p] }))}
          />
          {needsOption && (
            <OdooSelection
              aria-label="الشعبة أو الخيار"
              value={optionId}
              onChange={setOptionId}
              placeholder="اختر الشعبة"
              disabled={saving}
              options={choices.map((o) => ({ value: String(o.id), label: o.nameAr }))}
            />
          )}
          <div className="space-y-1">
            <label htmlFor={reasonId} className="text-xs font-medium text-slate-700">
              السبب (إلزامي)
            </label>
            <textarea
              id={reasonId}
              value={reason}
              maxLength={500}
              rows={3}
              disabled={saving}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            إلغاء
          </Button>
          <Button type="button" onClick={save} disabled={!canSave}>
            {saving ? 'جارٍ الحفظ…' : 'حفظ التعديل'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
