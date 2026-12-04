'use client';

import { useEffect, useRef, useState } from 'react';
import {
  type AdminOrientationOptionView,
  type StreamProfileView,
  type SubjectRow,
  streamProfileUpsertSchema,
} from '@oriachad/shared';
import { Copy, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { orientationAdminService } from '@/services/orientation-admin.service';

interface SubjectDraftRow {
  rowKey: number;
  subjectCode: string;
  coefficient: string;
}

interface OrientationOptionProfileCardProps {
  option: AdminOrientationOptionView;
  subjects: SubjectRow[];
  siblingOptions: AdminOrientationOptionView[];
  onProfileSaved: (optionId: number, profile: StreamProfileView) => void;
  onEdit: (option: AdminOrientationOptionView) => void;
  onDelete: (option: AdminOrientationOptionView) => void;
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
  }));
}

function validationMessage(issueCode: string | undefined, pathFirst: PropertyKey | undefined): string {
  if (issueCode === 'DUPLICATE_SUBJECT') return 'لا يمكن تكرار نفس المادة في الملمح.';
  if (pathFirst === 'defaultThreshold') return 'عتبة القبول الافتراضية يجب أن تكون بين 0 و 20.';
  if (pathFirst === 'subjects') return 'أضف مادة واحدة على الأقل بمعامل صحيح (1 إلى 20).';
  return 'تحقق من صحة قيم العتبة والمواد والمعاملات.';
}

export function OrientationOptionProfileCard({
  option,
  subjects,
  siblingOptions,
  onProfileSaved,
  onEdit,
  onDelete,
}: OrientationOptionProfileCardProps) {
  const keySeq = useRef(0);
  const nextRowKey = () => {
    keySeq.current += 1;
    return keySeq.current;
  };
  const [threshold, setThreshold] = useState(() =>
    option.profile ? String(option.profile.defaultThreshold) : '',
  );
  const [rows, setRows] = useState<SubjectDraftRow[]>(() =>
    toDraftRows(option.profile, nextRowKey),
  );
  const [copySourceId, setCopySourceId] = useState('');
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const profileUpdatedAt = option.profile?.updatedAt ?? null;
  useEffect(() => {
    setThreshold(option.profile ? String(option.profile.defaultThreshold) : '');
    setRows(toDraftRows(option.profile, nextRowKey));
  }, [option.profile, profileUpdatedAt]);

  const firstUnusedSubject = (): string => {
    const used = new Set(rows.map((r) => r.subjectCode));
    return subjects.find((s) => !used.has(s.code))?.code ?? subjects[0]?.code ?? '';
  };

  const handleAddRow = () => {
    const nextCode = firstUnusedSubject();
    if (!nextCode) return;
    setRows((prev) => [
      ...prev,
      { rowKey: nextRowKey(), subjectCode: nextCode, coefficient: '1' },
    ]);
    setSavedOk(false);
    setError(null);
  };

  const handleRemoveRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
    setSavedOk(false);
    setError(null);
  };

  const handleRowChange = (idx: number, field: keyof SubjectDraftRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
    setSavedOk(false);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedOk(false);

    const parsedThreshold = threshold.trim() === '' ? Number.NaN : Number(threshold);
    const parsedSubjects = rows.map((r) => ({
      subjectCode: r.subjectCode,
      coefficient: Number(r.coefficient),
    }));

    const check = streamProfileUpsertSchema.safeParse({
      defaultThreshold: parsedThreshold,
      subjects: parsedSubjects,
    });

    if (!check.success) {
      const issue = check.error.issues[0];
      setError(validationMessage(issue?.message, issue?.path[0]));
      return;
    }

    setSaving(true);
    try {
      const saved = await orientationAdminService.upsertProfile(option.id, check.data);
      onProfileSaved(option.id, saved);
      setSavedOk(true);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'فشل حفظ الملمح.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!copySourceId) return;
    setError(null);
    setSavedOk(false);
    setCopying(true);
    try {
      const copied = await orientationAdminService.copyFrom(option.id, Number(copySourceId));
      onProfileSaved(option.id, copied);
      setCopySourceId('');
      setSavedOk(true);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'فشل نسخ الملمح من التخصص الشقيق.');
    } finally {
      setCopying(false);
    }
  };

  const thresholdInputId = `threshold-${option.id}`;
  const copySelectId = `copy-from-${option.id}`;

  return (
    <article
      aria-labelledby={`option-title-${option.id}`}
      className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-4 text-start"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={`option-title-${option.id}`} className="text-sm font-bold text-foreground">
              {option.nameAr}
            </h3>
            {option.profile ? (
              <span className="inline-flex items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                ملمح مضبوط
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                دون ملمح
              </span>
            )}
          </div>
          <div className="flex gap-1">
            <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => onEdit(option)}>
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>تعديل الخيار</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs text-destructive" onClick={() => onDelete(option)}>
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>حذف الخيار</span>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {option.targetStreamNameAr ?? option.targetStreamCode ?? 'شعبة توجيه'}
            {option.targetSpecialtyNameAr ? ` · تخصص: ${option.targetSpecialtyNameAr}` : ''}
            {option.profile
              ? ` · آخر تحديث: ${option.profile.updatedAt.slice(0, 10)}`
              : ''}
          </p>
        </div>

        {siblingOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={copySelectId} className="sr-only">
              نسخ من تخصص شقيق لـ {option.nameAr}
            </label>
            <select
              id={copySelectId}
              value={copySourceId}
              onChange={(e) => setCopySourceId(e.target.value)}
              disabled={copying || saving}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="">اختر تخصصًا شقيقًا للنسخ…</option>
              {siblingOptions.map((sib) => (
                <option key={sib.id} value={String(sib.id)}>
                  {sib.targetSpecialtyNameAr ?? sib.nameAr}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!copySourceId || copying || saving}
              onClick={handleCopy}
              className="h-8 gap-1.5 text-xs"
            >
              <Copy className="size-3.5" aria-hidden="true" />
              <span>{copying ? 'جاري النسخ…' : 'نسخ من تخصص شقيق'}</span>
            </Button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
        >
          {error}
        </div>
      )}

      {savedOk && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-800"
        >
          تم حفظ الملمح بنجاح.
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-48 space-y-1">
            <label htmlFor={thresholdInputId} className="block text-xs font-semibold text-foreground">
              عتبة القبول الافتراضية (/20)
            </label>
            <input
              id={thresholdInputId}
              type="number"
              min={0}
              max={20}
              step="0.01"
              value={threshold}
              onChange={(e) => {
                setThreshold(e.target.value);
                setSavedOk(false);
                setError(null);
              }}
              placeholder="مثال: 12.00"
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddRow}
            disabled={subjects.length === 0 || rows.length >= 20}
            className="h-9 gap-1.5 text-xs"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>إضافة مادة</span>
          </Button>
        </div>

        {rows.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
            لم تُضف مواد بعد. اضغط «إضافة مادة» لتحديد المواد المميزة ومعاملاتها.
          </p>
        ) : (
          <div className="space-y-2">
            {rows.map((row, idx) => {
              const subjSelectId = `subject-${option.id}-${idx}`;
              const coefInputId = `coef-${option.id}-${idx}`;
              return (
                <div
                  key={row.rowKey}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-muted/20 p-2"
                >
                  <div className="min-w-48 flex-1 space-y-1">
                    <label htmlFor={subjSelectId} className="sr-only">
                      المادة {idx + 1}
                    </label>
                    <select
                      id={subjSelectId}
                      value={row.subjectCode}
                      onChange={(e) => handleRowChange(idx, 'subjectCode', e.target.value)}
                      className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      {subjects.map((subj) => (
                        <option key={subj.code} value={subj.code}>
                          {subj.nameAr} ({subj.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="w-28 space-y-1">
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
                      onChange={(e) => handleRowChange(idx, 'coefficient', e.target.value)}
                      placeholder="المعامل"
                      className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                  </div>

                  <button
                    type="button"
                    aria-label={`حذف المادة ${idx + 1}`}
                    onClick={() => handleRemoveRow(idx)}
                    className="inline-flex size-8 items-center justify-center rounded-md border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <Button
            type="submit"
            size="sm"
            disabled={saving || copying}
            className="gap-1.5 text-xs"
          >
            <Save className="size-3.5" aria-hidden="true" />
            <span>{saving ? 'جاري الحفظ…' : 'حفظ الملمح'}</span>
          </Button>
        </div>
      </form>
    </article>
  );
}
