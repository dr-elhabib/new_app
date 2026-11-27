'use client';

import { useEffect, useState } from 'react';
import { Coffee, RotateCcw, Save } from 'lucide-react';
import {
  type ClassDetail,
  type PatchClassInput,
  type SchoolSlot,
  formatClassCodeAr,
} from '@oriachad/shared';
import { SlotGrid } from '@/components/SlotGrid';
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

export interface ClassBreakSlotsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classId: number | null;
  classCode?: string;
  initialBreakSlots?: SchoolSlot[];
  onSuccess?: (updated: ClassDetail) => void;
}

/**
 * Self-contained dialog for viewing and editing a class's weekly break slots.
 * Owns its own draft state, lazy loading (when initialBreakSlots is omitted),
 * and PATCH submission lifecycle.
 */
export function ClassBreakSlotsDialog({
  open,
  onOpenChange,
  classId,
  classCode,
  initialBreakSlots,
  onSuccess,
}: ClassBreakSlotsDialogProps) {
  const [breakSlots, setBreakSlots] = useState<SchoolSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || classId == null) return;

    setErrorMsg(null);

    if (initialBreakSlots !== undefined) {
      setBreakSlots(initialBreakSlots);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    classesService
      .getById(classId)
      .then((data) => {
        if (!cancelled) {
          setBreakSlots(data.breakSlots ?? []);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'فشل تحميل فترات الراحة للقسم.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, classId, initialBreakSlots]);

  const handleSave = async () => {
    if (classId == null) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload: PatchClassInput = { breakSlots };
      const updated = await classesService.patch(classId, payload);
      setBreakSlots(updated.breakSlots ?? []);
      onSuccess?.(updated);
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل حفظ فترات الراحة الأسبوعية للقسم.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-4xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
        <DialogHeader className="px-6 py-4 border-b border-border bg-muted/20 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pe-6">
            <div>
              <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <span>فترات الراحة الأسبوعية للقسم</span>
                {classCode && (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                    {formatClassCodeAr(classCode)}
                  </span>
                )}
              </DialogTitle>
              <DialogDescription className="text-xs mt-1">
                حدد الحصص التي لا يدرس فيها القسم (فترات فراغ / راحة أسبوعية) لتنظيم أنشطة التوجيه والمقابلات الجماعية.
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex h-8 items-center rounded-full bg-amber-50 border border-amber-200/80 px-3 text-xs font-bold text-amber-800 gap-1.5">
                <Coffee className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                <span>{breakSlots.length} فترات راحة محددة</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading || saving}
                onClick={() => setBreakSlots([])}
                className="gap-1.5 h-8 text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                <span>مسح الكل</span>
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="px-6 py-5 overflow-y-auto flex-1 min-h-0 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl text-xs border bg-destructive/10 border-destructive/20 text-destructive flex items-center justify-between"
            >
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                aria-label="إغلاق التنبيه"
                className="font-bold text-sm px-1.5"
              >
                ×
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-muted-foreground text-sm">
              جاري تحميل فترات الراحة…
            </div>
          ) : (
            <SlotGrid
              value={breakSlots}
              onChange={setBreakSlots}
              activeLabel="فترة فراغ / راحة"
              inactiveLabel="حصة دراسة"
              showMiddayBreak={true}
              interactiveDrag={true}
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
            disabled={loading || saving}
            onClick={handleSave}
            className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? 'جاري الحفظ…' : 'حفظ فترات الراحة'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
