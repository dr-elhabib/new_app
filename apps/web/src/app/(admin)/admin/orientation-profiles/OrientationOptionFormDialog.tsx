'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import {
  type AdminOrientationOptionView,
  ORIENTATION_LEVELS,
  ORIENTATION_OPTION_TYPE_AR,
  type OrientationOptionType,
  orientationLevelLabelAr,
  type SpecialtyView,
  type StreamRow,
} from '@oriachad/shared';
import { OdooSelection } from '@/components/odoo/inputs/OdooSelection';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fetchStreams } from '@/lib/curriculum-data';
import { orientationAdminService } from '@/services/orientation-admin.service';
import { specialtiesService } from '@/services/specialties.service';

type Level = (typeof ORIENTATION_LEVELS)[number];
const TYPES: OrientationOptionType[] = ['STREAM', 'VOCATIONAL_EDUCATION', 'VOCATIONAL_TRAINING'];
/** Where students of each level go next: the target streams are those of that level. */
const NEXT_LEVEL: Record<Level, string> = { '4AM': '1AS', '1AS': '2AS' };

const inputClass =
  'w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring';

const streamsFor = (streams: StreamRow[], level: string) =>
  streams.filter((s) => !s.levels || s.levels.length === 0 || s.levels.includes(level));

/**
 * Self-contained dialog to add or edit one orientation option (spec §6). A stream with specialties
 * is offered through one of its specialties; the name defaults to the target, shown with its stream.
 */
export function OrientationOptionFormDialog({
  open,
  onOpenChange,
  option,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The option to edit, or null to add one. */
  option: AdminOrientationOptionView | null;
  onSaved: (saved: AdminOrientationOptionView) => void;
}) {
  const nameId = useId();
  const orderId = useId();
  const [streams, setStreams] = useState<StreamRow[]>([]);
  const [specialties, setSpecialties] = useState<SpecialtyView[]>([]);
  const [loading, setLoading] = useState(false);
  const [level, setLevel] = useState<Level>('4AM');
  const [source, setSource] = useState('');
  const [type, setType] = useState<OrientationOptionType>('STREAM');
  const [targetStreamId, setTargetStreamId] = useState('');
  const [specialtyId, setSpecialtyId] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [orderIndex, setOrderIndex] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLevel(option?.levelCode === '1AS' ? '1AS' : '4AM');
    setSource(option?.sourceStreamCode ?? '');
    setType(option?.type ?? 'STREAM');
    setTargetStreamId(option?.targetStreamId ? String(option.targetStreamId) : '');
    setSpecialtyId(option?.targetSpecialtyId ? String(option.targetSpecialtyId) : '');
    setNameAr(option?.nameAr ?? '');
    setNameTouched(option !== null);
    setOrderIndex(String(option?.orderIndex ?? 0));
    setError(null);
    let cancelled = false;
    setLoading(true);
    Promise.all([fetchStreams(), specialtiesService.list()])
      .then(([s, sp]) => {
        if (cancelled) return;
        setStreams(s);
        setSpecialties(sp.filter((x) => !x.retired));
      })
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : 'تعذر تحميل الشعب.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, option]);

  const sourceStreams = useMemo(() => streamsFor(streams, '1AS'), [streams]);
  const targetStreams = useMemo(() => streamsFor(streams, NEXT_LEVEL[level]), [streams, level]);
  const target = streams.find((s) => String(s.id) === targetStreamId) ?? null;
  const targetSpecialties = target ? specialties.filter((sp) => sp.streamCode === target.code) : [];
  const needsSpecialty = type === 'STREAM' && targetSpecialties.length > 0;

  /** The name the option gets unless the admin typed one. */
  const suggestName = (nextType: OrientationOptionType, streamId: string, nextSpecialtyId: string): string => {
    if (nextType !== 'STREAM') return ORIENTATION_OPTION_TYPE_AR[nextType];
    const s = streams.find((x) => String(x.id) === streamId);
    const sp = specialties.find((x) => String(x.id) === nextSpecialtyId);
    if (sp) return `${sp.nameAr} — تابعة لشعبة ${sp.streamNameAr}`;
    return s?.nameAr ?? '';
  };
  const pick = (next: { type?: OrientationOptionType; streamId?: string; specialtyId?: string }) => {
    const t = next.type ?? type;
    const st = next.streamId ?? targetStreamId;
    const sp = next.specialtyId ?? specialtyId;
    if (!nameTouched) setNameAr(suggestName(t, st, sp));
  };

  const valid =
    nameAr.trim() !== '' &&
    (level === '4AM' || source !== '') &&
    (type !== 'STREAM' || (targetStreamId !== '' && (!needsSpecialty || specialtyId !== '')));

  const save = async () => {
    setSaving(true);
    setError(null);
    const body = {
      levelCode: level,
      sourceStreamCode: level === '1AS' ? source : null,
      type,
      targetStreamId: type === 'STREAM' ? Number(targetStreamId) : null,
      targetSpecialtyId: type === 'STREAM' && needsSpecialty ? Number(specialtyId) : null,
      nameAr: nameAr.trim(),
      orderIndex: Number(orderIndex) || 0,
    };
    try {
      const saved = option
        ? await orientationAdminService.updateOption(option.id, body)
        : await orientationAdminService.createOption(body);
      onSaved(saved);
      onOpenChange(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الخيار.');
    } finally {
      setSaving(false);
    }
  };

  const busy = saving || loading;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pe-6 text-base">{option ? 'تعديل خيار توجيه' : 'إضافة خيار توجيه'}</DialogTitle>
          <DialogDescription className="text-xs">
            ما يمكن أن يرغب فيه تلميذ المستوى. إذا كانت للشعبة تخصصات يُضاف خيار لكل تخصص بدل الشعبة.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          {error && (
            <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 p-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <OdooSelection
            aria-label="المستوى"
            value={level}
            disabled={busy}
            placeholder=""
            onChange={(v) => {
              setLevel(v === '1AS' ? '1AS' : '4AM');
              setTargetStreamId('');
              setSpecialtyId('');
              if (!nameTouched) setNameAr(type === 'STREAM' ? '' : ORIENTATION_OPTION_TYPE_AR[type]);
            }}
            options={ORIENTATION_LEVELS.map((l) => ({ value: l, label: orientationLevelLabelAr(l, null) }))}
          />
          {level === '1AS' && (
            <OdooSelection
              aria-label="الشعبة المصدر"
              value={source}
              disabled={busy}
              placeholder="اختر الجذع المشترك"
              onChange={setSource}
              options={sourceStreams.map((s) => ({ value: s.code, label: s.nameAr }))}
            />
          )}
          <OdooSelection
            aria-label="نوع الخيار"
            value={type}
            disabled={busy}
            placeholder=""
            onChange={(v) => {
              const t = TYPES.find((x) => x === v) ?? 'STREAM';
              setType(t);
              pick({ type: t });
            }}
            options={TYPES.map((t) => ({ value: t, label: ORIENTATION_OPTION_TYPE_AR[t] }))}
          />
          {type === 'STREAM' && (
            <OdooSelection
              aria-label="الشعبة الهدف"
              value={targetStreamId}
              disabled={busy}
              placeholder="اختر الشعبة"
              onChange={(v) => {
                setTargetStreamId(v);
                setSpecialtyId('');
                pick({ streamId: v, specialtyId: '' });
              }}
              options={targetStreams.map((s) => ({ value: String(s.id), label: s.nameAr }))}
            />
          )}
          {needsSpecialty && (
            <OdooSelection
              aria-label="التخصص"
              value={specialtyId}
              disabled={busy}
              placeholder="اختر التخصص"
              onChange={(v) => {
                setSpecialtyId(v);
                pick({ specialtyId: v });
              }}
              options={targetSpecialties.map((sp) => ({ value: String(sp.id), label: sp.nameAr }))}
            />
          )}
          <div className="space-y-1">
            <label htmlFor={nameId} className="text-xs font-medium text-foreground">
              الاسم المعروض
            </label>
            <input
              id={nameId}
              value={nameAr}
              maxLength={150}
              disabled={busy}
              onChange={(e) => {
                setNameAr(e.target.value);
                setNameTouched(true);
              }}
              className={inputClass}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={orderId} className="text-xs font-medium text-foreground">
              الترتيب
            </label>
            <input
              id={orderId}
              type="number"
              min={0}
              max={1000}
              value={orderIndex}
              disabled={busy}
              onChange={(e) => setOrderIndex(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            إلغاء
          </Button>
          <Button type="button" onClick={save} disabled={!valid || busy}>
            {saving ? 'جارٍ الحفظ…' : 'حفظ'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
