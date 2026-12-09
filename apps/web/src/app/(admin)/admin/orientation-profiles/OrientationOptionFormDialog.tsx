'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  type AdminOrientationOptionView,
  ORIENTATION_LEVELS,
  ORIENTATION_OPTION_TYPE_AR,
  type OrientationOptionType,
  orientationLevelLabelAr,
  type SpecialtyView,
  type StreamProfileUpsertInput,
  type StreamProfileView,
  streamProfileUpsertSchema,
  type StreamRow,
  type SubjectRow,
} from '@oriachad/shared';
import { Copy, Plus, Save, SlidersHorizontal, Trash2 } from 'lucide-react';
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
import { fetchStreams } from '@/lib/curriculum-data';
import { orientationAdminService } from '@/services/orientation-admin.service';
import { specialtiesService } from '@/services/specialties.service';

type Level = (typeof ORIENTATION_LEVELS)[number];
const TYPES: OrientationOptionType[] = ['STREAM', 'VOCATIONAL_EDUCATION', 'VOCATIONAL_TRAINING'];
/** Where students of each level go next: the target streams are those of that level. */
const NEXT_LEVEL: Record<Level, string> = { '4AM': '1AS', '1AS': '2AS' };

const inputClass =
  'flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring';

const streamsFor = (streams: StreamRow[], level: string) =>
  streams.filter((s) => !s.levels || s.levels.length === 0 || s.levels.includes(level));

interface SubjectDraftRow {
  rowKey: number;
  subjectCode: string;
  coefficient: string;
  threshold: string;
}

function toDraftRows(
  profile: StreamProfileView | null,
  nextKey: () => number,
): SubjectDraftRow[] {
  if (!profile) return [];
  return profile.subjects.map((s) => ({
    rowKey: nextKey(),
    subjectCode: s.subjectCode,
    coefficient: String(s.coefficient),
    threshold: s.threshold !== null && s.threshold !== undefined ? String(s.threshold) : '',
  }));
}

function profileValidationMessage(issueCode: string | undefined, pathFirst: PropertyKey | undefined): string {
  if (issueCode === 'DUPLICATE_SUBJECT') return 'لا يمكن تكرار نفس المادة في الملمح.';
  if (pathFirst === 'defaultThreshold') return 'عتبة القبول الافتراضية يجب أن تكون بين 0 و 20.';
  if (pathFirst === 'subjects') return 'تحقق من صحة المواد والمعاملات (1 إلى 20) وعتبات المواد (0 إلى 20).';
  return 'تحقق من صحة قيم العتبة والمواد والمعاملات.';
}

/**
 * Unified self-contained dialog to add or edit an orientation option and, for
 * STREAM options, configure its threshold, key subjects, coefficients, and subject thresholds.
 */
export function OrientationOptionFormDialog({
  open,
  onOpenChange,
  option,
  subjects,
  siblingOptions,
  onSaved,
  onProfileCopied,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The option to edit, or null to add one. */
  option: AdminOrientationOptionView | null;
  subjects: SubjectRow[];
  siblingOptions: AdminOrientationOptionView[];
  onSaved: (saved: AdminOrientationOptionView) => void;
  onProfileCopied?: (optionId: number, profile: StreamProfileView) => void;
}) {
  const nameId = useId();
  const orderId = useId();
  const thresholdInputId = useId();
  const keySeq = useRef(0);
  const nextRowKey = () => {
    keySeq.current += 1;
    return keySeq.current;
  };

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

  const [threshold, setThreshold] = useState('');
  const [rows, setRows] = useState<SubjectDraftRow[]>([]);
  const [copySourceId, setCopySourceId] = useState('');
  const [copying, setCopying] = useState(false);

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
    setThreshold(option?.profile ? String(option.profile.defaultThreshold) : '');
    setRows(toDraftRows(option?.profile ?? null, nextRowKey));
    setCopySourceId('');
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

  const firstUnusedSubject = (): string => {
    const used = new Set(rows.map((r) => r.subjectCode));
    return subjects.find((s) => !used.has(s.code))?.code ?? subjects[0]?.code ?? '';
  };

  const handleAddRow = () => {
    const nextCode = firstUnusedSubject();
    if (!nextCode) return;
    setRows((prev) => [
      ...prev,
      { rowKey: nextRowKey(), subjectCode: nextCode, coefficient: '1', threshold: '' },
    ]);
    setError(null);
  };

  const handleRemoveRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
    setError(null);
  };

  const handleRowChange = (idx: number, field: keyof SubjectDraftRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
    setError(null);
  };

  const handleCopyFrom = async () => {
    if (!option) return;
    const sourceId = Number(copySourceId);
    if (!Number.isInteger(sourceId) || sourceId <= 0) return;
    setCopying(true);
    setError(null);
    try {
      const copied = await orientationAdminService.copyFrom(option.id, sourceId);
      setThreshold(String(copied.defaultThreshold));
      setRows(toDraftRows(copied, nextRowKey));
      setCopySourceId('');
      onProfileCopied?.(option.id, copied);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'فشل نسخ الملمح.');
    } finally {
      setCopying(false);
    }
  };

  const valid =
    nameAr.trim() !== '' &&
    (level === '4AM' || source !== '') &&
    (type !== 'STREAM' || (targetStreamId !== '' && (!needsSpecialty || specialtyId !== '')));

  const save = async () => {
    setError(null);

    let profileData: StreamProfileUpsertInput | null = null;
    const hasProfileInput = type === 'STREAM' && (threshold.trim() !== '' || rows.length > 0);
    if (hasProfileInput) {
      const parsedThreshold = threshold.trim() === '' ? Number.NaN : Number(threshold);
      const parsedSubjects = rows.map((r) => ({
        subjectCode: r.subjectCode,
        coefficient: Number(r.coefficient),
        threshold: r.threshold.trim() === '' ? null : Number(r.threshold),
      }));
      const check = streamProfileUpsertSchema.safeParse({
        defaultThreshold: parsedThreshold,
        subjects: parsedSubjects,
      });
      if (!check.success) {
        const issue = check.error.issues[0];
        setError(profileValidationMessage(issue?.message, issue?.path[0]));
        return;
      }
      profileData = check.data;
    }

    setSaving(true);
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
      if (profileData) {
        const savedProfile = await orientationAdminService.upsertProfile(saved.id, profileData);
        onSaved({ ...saved, profile: savedProfile });
      } else {
        onSaved(saved);
      }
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
      <DialogContent className="max-h-[90vh] max-w-[95vw] overflow-y-auto sm:max-w-2xl text-start" dir="rtl">
        <DialogHeader>
          <DialogTitle className="pe-6 text-base">
            {option ? `تعديل خيار التوجيه: ${option.nameAr}` : 'إضافة خيار توجيه'}
          </DialogTitle>
          <DialogDescription className="text-xs">
            حدّد بيانات خيار التوجيه، وللشعب الأكاديمية اضبط العتبة العامة والمواد المميزة وعتباتها.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {error && (
            <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          {/* Section 1: Option metadata */}
          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5">
            <h3 className="text-xs font-bold text-slate-700">بيانات الخيار</h3>
            <div className="grid gap-3 sm:grid-cols-2">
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
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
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
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Stream Profile (threshold + subjects) */}
          {type === 'STREAM' && (
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <SlidersHorizontal className="size-3.5 text-slate-500" aria-hidden="true" />
                  <span>إعدادات الملمح والعتبات</span>
                </h3>
                {option && siblingOptions.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`نسخ الملمح إلى ${option.nameAr} من`}
                      value={copySourceId}
                      onChange={(e) => setCopySourceId(e.target.value)}
                      className="h-8 rounded-lg border border-input bg-background px-2 text-xs text-foreground"
                    >
                      <option value="">نسخ من تخصص شقيق…</option>
                      {siblingOptions.map((sib) => (
                        <option key={sib.id} value={sib.id}>
                          {sib.nameAr}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!copySourceId || copying}
                      onClick={handleCopyFrom}
                      className="h-8 gap-1 text-xs"
                    >
                      <Copy className="size-3.5" aria-hidden="true" />
                      <span>{copying ? 'جاري النسخ…' : 'نسخ'}</span>
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="w-52 space-y-1">
                  <label htmlFor={thresholdInputId} className="block text-xs font-medium text-foreground">
                    عتبة القبول الافتراضية (/20)
                  </label>
                  <input
                    id={thresholdInputId}
                    type="number"
                    min={0}
                    max={20}
                    step="0.01"
                    value={threshold}
                    disabled={busy}
                    onChange={(e) => {
                      setThreshold(e.target.value);
                      setError(null);
                    }}
                    placeholder="مثال: 12.00"
                    className={`${inputClass} tabular-nums`}
                  />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddRow}
                  disabled={busy || subjects.length === 0 || rows.length >= 20}
                  className="h-9 gap-1.5 rounded-lg text-xs"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>إضافة مادة</span>
                </Button>
              </div>

              {rows.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                  لم تُضف مواد بعد. اضغط «إضافة مادة» لتحديد المواد المميزة ومعاملاتها وعتباتها.
                </p>
              ) : (
                <div className="max-h-60 space-y-2 overflow-y-auto pe-1">
                  <div className="grid grid-cols-[1fr_5rem_7rem_2rem] gap-2 px-2 text-[11px] font-semibold text-slate-500">
                    <span>المادة</span>
                    <span>المعامل</span>
                    <span>عتبة المادة (/20)</span>
                    <span className="sr-only">حذف</span>
                  </div>
                  {rows.map((row, idx) => {
                    const subjSelectId = `profile-subject-${idx}`;
                    const coefInputId = `profile-coef-${idx}`;
                    const subjThresholdInputId = `profile-threshold-${idx}`;
                    return (
                      <div
                        key={row.rowKey}
                        className="grid grid-cols-[1fr_5rem_7rem_2rem] items-center gap-2 rounded-lg border border-border/70 bg-muted/20 p-1.5"
                      >
                        <div>
                          <label htmlFor={subjSelectId} className="sr-only">
                            المادة {idx + 1}
                          </label>
                          <select
                            id={subjSelectId}
                            value={row.subjectCode}
                            disabled={busy}
                            onChange={(e) => handleRowChange(idx, 'subjectCode', e.target.value)}
                            className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          >
                            {subjects.map((subj) => (
                              <option key={subj.code} value={subj.code}>
                                {subj.nameAr} ({subj.code})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor={coefInputId} className="sr-only">
                            معامل المادة {idx + 1}
                          </label>
                          <input
                            id={coefInputId}
                            type="number"
                            min={1}
                            max={20}
                            step={1}
                            value={row.coefficient}
                            disabled={busy}
                            onChange={(e) => handleRowChange(idx, 'coefficient', e.target.value)}
                            placeholder="المعامل"
                            className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>

                        <div>
                          <label htmlFor={subjThresholdInputId} className="sr-only">
                            عتبة المادة {idx + 1}
                          </label>
                          <input
                            id={subjThresholdInputId}
                            type="number"
                            min={0}
                            max={20}
                            step="0.01"
                            value={row.threshold}
                            disabled={busy}
                            onChange={(e) => handleRowChange(idx, 'threshold', e.target.value)}
                            placeholder="اختياري"
                            className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>

                        <button
                          type="button"
                          aria-label={`حذف المادة ${idx + 1}`}
                          onClick={() => handleRemoveRow(idx)}
                          disabled={busy}
                          className="inline-flex size-8 items-center justify-center rounded-md border border-destructive/30 bg-destructive/10 text-destructive transition-colors hover:bg-destructive/20"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            إلغاء
          </Button>
          <Button type="button" onClick={save} disabled={!valid || busy} className="gap-1.5">
            <Save className="size-3.5" aria-hidden="true" />
            <span>{saving ? 'جارٍ الحفظ…' : 'حفظ'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
