'use client';

import { useEffect, useState } from 'react';
import {
  type AdminSpecialtyInput,
  adminSpecialtyInputSchema,
  type SpecialtyView,
} from '@oriachad/shared';
import { OdooInput } from '@/components/odoo/inputs';
import { OdooGroup } from '@/components/odoo/layout';
import { ApiClientError } from '@/lib/api';
import { specialtiesService } from '@/services/specialties.service';

interface SpecialtyFormDialogProps {
  open: boolean;
  specialty: SpecialtyView | null;
  onClose: () => void;
  onSuccess: () => void;
}

const STREAM_OPTIONS: ReadonlyArray<{ code: 'TM' | 'LE'; label: string }> = [
  { code: 'TM', label: 'الهندسة (TM)' },
  { code: 'LE', label: 'لغات أجنبية (LE)' },
];

function parseVariants(raw: string): string[] {
  return raw
    .split(/[\n,،]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractApiErrorMessage(err: unknown): string {
  if (err instanceof ApiClientError) {
    const details = err.details as
      | { issues?: Array<{ message?: string }> }
      | Array<{ message?: string }>
      | undefined;
    if (
      details &&
      'issues' in details &&
      Array.isArray(details.issues) &&
      details.issues[0]?.message
    ) {
      return details.issues[0].message;
    }
    if (Array.isArray(details) && details[0]?.message) {
      return details[0].message;
    }
    if (err.field) {
      return `خطأ في الحقل (${err.field}): ${err.message}`;
    }
    return err.message;
  }
  return err instanceof Error && err.message ? err.message : 'حدث خطأ أثناء الحفظ';
}

export function SpecialtyFormDialog({
  open,
  specialty,
  onClose,
  onSuccess,
}: SpecialtyFormDialogProps) {
  const [streamCode, setStreamCode] = useState<'TM' | 'LE'>('TM');
  const [code, setCode] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [variantsText, setVariantsText] = useState('');
  const [orderIndex, setOrderIndex] = useState(1);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (specialty) {
      setStreamCode(specialty.streamCode === 'LE' ? 'LE' : 'TM');
      setCode(specialty.code);
      setNameAr(specialty.nameAr);
      setVariantsText(specialty.nameVariants.join('، '));
      setOrderIndex(specialty.orderIndex);
    } else {
      setStreamCode('TM');
      setCode('');
      setNameAr('');
      setVariantsText('');
      setOrderIndex(1);
    }
    setFormError(null);
  }, [open, specialty]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload: AdminSpecialtyInput = {
      streamCode,
      code: code.trim(),
      nameAr: nameAr.trim(),
      nameVariants: parseVariants(variantsText),
      orderIndex,
    };

    const validation = adminSpecialtyInputSchema.safeParse(payload);
    if (!validation.success) {
      setFormError(validation.error.issues[0]?.message || 'تحقق من البيانات المدخلة.');
      return;
    }

    setSaving(true);
    try {
      if (specialty) {
        await specialtiesService.update(specialty.id, validation.data);
      } else {
        await specialtiesService.create(validation.data);
      }
      onSuccess();
    } catch (err: unknown) {
      setFormError(extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="specialty-dialog-title"
    >
      <div className="w-full max-w-xl flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
        <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between">
          <h2 id="specialty-dialog-title" className="text-lg font-bold text-foreground">
            {specialty ? 'تعديل التخصص' : 'إضافة تخصص جديد'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="px-6 py-5 space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive font-medium"
              >
                {formError}
              </div>
            )}

            <OdooGroup title="بيانات التخصص" colSpan={2}>
              <div className="space-y-1.5">
                <label htmlFor="specialty-stream" className="text-xs font-semibold text-foreground">
                  الشعبة <span className="text-destructive">*</span>
                </label>
                <select
                  id="specialty-stream"
                  value={streamCode}
                  onChange={(e) => setStreamCode(e.target.value === 'LE' ? 'LE' : 'TM')}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {STREAM_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="specialty-code" className="text-xs font-semibold text-foreground">
                  الرمز <span className="text-destructive">*</span>
                </label>
                <OdooInput
                  id="specialty-code"
                  type="text"
                  required
                  placeholder="مثال: CIV"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onClear={() => setCode('')}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="specialty-name" className="text-xs font-semibold text-foreground">
                  الاسم بالعربية <span className="text-destructive">*</span>
                </label>
                <OdooInput
                  id="specialty-name"
                  type="text"
                  required
                  placeholder="مثال: هندسة مدنية"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  onClear={() => setNameAr('')}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="specialty-order" className="text-xs font-semibold text-foreground">
                  الترتيب <span className="text-destructive">*</span>
                </label>
                <input
                  id="specialty-order"
                  type="number"
                  min={0}
                  required
                  value={orderIndex}
                  onChange={(e) => setOrderIndex(Number(e.target.value))}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-1.5 col-span-full">
                <label htmlFor="specialty-variants" className="text-xs font-semibold text-foreground">
                  الصيغ البديلة (مفصولة بفاصلة أو سطر جديد) <span className="text-destructive">*</span>
                </label>
                <textarea
                  id="specialty-variants"
                  rows={3}
                  required
                  placeholder="هندسة مدنية، مدنية"
                  value={variantsText}
                  onChange={(e) => setVariantsText(e.target.value)}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
            </OdooGroup>
          </div>

          <div className="px-6 py-4 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-primary text-primary-foreground px-5 text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-xs"
            >
              {saving ? 'جاري الحفظ…' : 'حفظ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
