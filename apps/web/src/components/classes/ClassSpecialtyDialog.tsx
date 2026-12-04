'use client';

import { useEffect, useState } from 'react';
import {
  type ClassDetail,
  formatClassCodeAr,
  parseClassCode,
  type SpecialtyView,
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
import { classesService } from '@/services/classes.service';
import { profileService } from '@/services/profile.service';
import { specialtiesService } from '@/services/specialties.service';

const NO_SPECIALTY = 'none';

export interface ClassSpecialtyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classId: number;
  classCode: string;
  currentSpecialtyId: number | null;
  onSuccess?: (updated: ClassDetail) => void;
}

/**
 * Self-contained dialog for setting a class's specialty (تخصص). It lists only the specialties
 * the establishment offers in the class's stream.
 */
export function ClassSpecialtyDialog({
  open,
  onOpenChange,
  classId,
  classCode,
  currentSpecialtyId,
  onSuccess,
}: ClassSpecialtyDialogProps) {
  const [options, setOptions] = useState<SpecialtyView[]>([]);
  const [value, setValue] = useState<string>(NO_SPECIALTY);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    setValue(currentSpecialtyId !== null ? String(currentSpecialtyId) : NO_SPECIALTY);
    setErrorMsg(null);

    const streamCode = parseClassCode(classCode)?.stream ?? null;
    let cancelled = false;
    setLoading(true);
    Promise.all([specialtiesService.list(), profileService.getSpecialties()])
      .then(([catalogue, offered]) => {
        if (cancelled) return;
        const offeredIds = new Set(offered);
        setOptions(
          catalogue.filter((s) => s.streamCode === streamCode && offeredIds.has(s.id)),
        );
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'فشل تحميل التخصصات.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, classCode, currentSpecialtyId]);

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const updated = await classesService.patch(classId, {
        specialtyId: value === NO_SPECIALTY ? null : Number(value),
      });
      onSuccess?.(updated);
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل حفظ تخصص القسم.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-md p-0 overflow-hidden flex flex-col">
        <DialogHeader className="px-6 py-4 border-b border-border bg-muted/20 shrink-0">
          <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2 pe-6">
            <span>تخصص القسم</span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
              {formatClassCodeAr(classCode)}
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs mt-1">
            تظهر هنا التخصصات المتوفرة في المؤسسة لشعبة هذا القسم فقط.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-4 space-y-3">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl text-xs border bg-destructive/10 border-destructive/20 text-destructive"
            >
              {errorMsg}
            </div>
          )}
          {loading ? (
            <p className="text-xs text-muted-foreground">جاري تحميل التخصصات…</p>
          ) : options.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              لا يوجد تخصص متوفر لهذه الشعبة. أضف التخصصات المتوفرة من صفحة إعدادات المؤسسة.
            </p>
          ) : (
            <OdooSelection
              aria-label="تخصص القسم"
              value={value}
              onChange={setValue}
              placeholder=""
              disabled={saving}
              options={[
                { value: NO_SPECIALTY, label: 'بدون تخصص' },
                ...options.map((s) => ({ value: String(s.id), label: s.nameAr })),
              ]}
            />
          )}
        </div>

        <DialogFooter className="mt-0 px-6 py-4 border-t border-border bg-muted/20 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={loading || saving || options.length === 0}
            onClick={handleSave}
          >
            {saving ? 'جاري الحفظ…' : 'حفظ التخصص'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
