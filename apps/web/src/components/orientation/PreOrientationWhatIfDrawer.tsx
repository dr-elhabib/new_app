'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import {
  calculatePreOrientation,
  type PreOrientationInput,
  type PreOrientationResult,
  type PreOrientationSettingsBody,
  type TargetStreamCapacitySettings,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const seatsOf = (cfg: TargetStreamCapacitySettings | undefined) =>
  cfg ? Math.max(0, cfg.classes * cfg.maxPerClass - cfg.reservedSeats) : 0;

function SeatInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="text-[11px] text-slate-500">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="w-16 rounded-md border border-slate-300 px-1.5 py-0.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
      />
    </div>
  );
}

/**
 * «ماذا لو»: tries other seats on the frozen inputs, recomputed in the browser with the same
 * pure engine the server runs. Nothing is sent until «تطبيق», which saves the settings.
 */
export function PreOrientationWhatIfDrawer({
  open,
  onOpenChange,
  inputs,
  baseResult,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inputs: PreOrientationInput;
  baseResult: PreOrientationResult;
  /** Receives only the tried seats; the page merges them into the current settings. */
  onApply: (targetStreams: PreOrientationSettingsBody['targetStreams']) => Promise<void>;
}) {
  const [targets, setTargets] = useState(inputs.settings.targetStreams);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (open) setTargets(inputs.settings.targetStreams);
  }, [open, inputs.settings.targetStreams]);

  const streams = inputs.options.filter((o) => o.type === 'STREAM' && targets[String(o.id)] !== undefined);
  const trial = useMemo(
    () => (open ? calculatePreOrientation({ ...inputs, settings: { ...inputs.settings, targetStreams: targets } }) : null),
    [open, inputs, targets],
  );
  const baseBy = new Map(baseResult.streams.map((s) => [s.optionId, s]));
  const trialBy = new Map((trial?.streams ?? []).map((s) => [s.optionId, s]));
  const changed = JSON.stringify(targets) !== JSON.stringify(inputs.settings.targetStreams);

  const setField = (id: number, field: 'classes' | 'maxPerClass' | 'reservedSeats', value: number) =>
    setTargets((t) => {
      const cur = t[String(id)];
      return cur ? { ...t, [String(id)]: { ...cur, [field]: value } } : t;
    });

  const apply = async () => {
    setApplying(true);
    try {
      await onApply(targets);
      onOpenChange(false);
    } finally {
      setApplying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent side="start" className="w-[28rem] max-w-[95vw] space-y-3">
        <DialogHeader>
          <DialogTitle className="pe-6 text-base">ماذا لو؟</DialogTitle>
          <DialogDescription className="text-xs">
            غيّر المقاعد وشاهد أثرها فورًا. لا يُحفظ شيء حتى «تطبيق»، وبعده يجب إعادة التوليد.
          </DialogDescription>
        </DialogHeader>
        {streams.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد شعب بمقاعد مضبوطة.</p>
        ) : (
          <ul className="space-y-3">
            {streams.map((o) => {
              const cfg = targets[String(o.id)]!;
              const before = baseBy.get(o.id);
              const after = trialBy.get(o.id);
              return (
                <li key={o.id} className="rounded-lg border border-slate-200 p-2">
                  <p className="text-sm font-medium text-slate-800">{o.nameAr}</p>
                  <div className="mt-1 flex flex-wrap items-end gap-2">
                    <SeatInput label="الأقسام" value={cfg.classes} onChange={(v) => setField(o.id, 'classes', v)} />
                    <SeatInput label="الحد للقسم" value={cfg.maxPerClass} onChange={(v) => setField(o.id, 'maxPerClass', v)} />
                    <SeatInput label="محجوزة" value={cfg.reservedSeats} onChange={(v) => setField(o.id, 'reservedSeats', v)} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600" data-testid={`whatif-${o.id}`}>
                    المقاعد {seatsOf(inputs.settings.targetStreams[String(o.id)])} ← {seatsOf(cfg)} · الموجّهون{' '}
                    {before?.totalAdmitted ?? 0} ← {after?.totalAdmitted ?? 0} · في الانتظار {before?.waitingCount ?? 0} ←{' '}
                    {after?.waitingCount ?? 0}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={applying}>
            إغلاق
          </Button>
          <Button type="button" onClick={apply} disabled={!changed || applying}>
            {applying ? 'جارٍ التطبيق…' : 'تطبيق'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
