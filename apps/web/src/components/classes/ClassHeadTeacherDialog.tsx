'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Search, UserCheck, UserPlus, UserX } from 'lucide-react';
import {
  type ClassDetail,
  type PatchClassInput,
  type ProfessorRow,
  formatClassCodeAr,
} from '@oriachad/shared';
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
import { classesService } from '@/services/classes.service';
import { professorsService } from '@/services/professors.service';

export interface ClassHeadTeacherDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classId: number;
  classCode?: string;
  currentHeadTeacher: { id: number; fullName: string } | null;
  classProfessorIds?: number[];
  onSuccess?: (updated: ClassDetail) => void;
}

/**
 * Self-contained dialog for assigning or clearing the head teacher (الأستاذ الرئيسي المنسق)
 * of a class, with a direct link to import/manage professors when needed.
 */
export function ClassHeadTeacherDialog({
  open,
  onOpenChange,
  classId,
  classCode,
  currentHeadTeacher,
  classProfessorIds = [],
  onSuccess,
}: ClassHeadTeacherDialogProps) {
  const [professors, setProfessors] = useState<ProfessorRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    setSelectedId(currentHeadTeacher?.id ?? null);
    setSearch('');
    setErrorMsg(null);

    let cancelled = false;
    setLoading(true);
    professorsService
      .list({ active: true, limit: 200 })
      .then((res) => {
        if (!cancelled) {
          setProfessors(Array.isArray(res?.items) ? res.items : []);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'فشل تحميل قائمة الأساتذة.');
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
  }, [open, currentHeadTeacher?.id]);

  const classProfSet = useMemo(() => new Set(classProfessorIds), [classProfessorIds]);

  const filteredProfessors = useMemo(() => {
    const term = search.trim().toLowerCase();
    const matched = term
      ? professors.filter(
          (p) =>
            p.fullName.toLowerCase().includes(term) ||
            (p.subjectNameAr ?? p.subjectCode).toLowerCase().includes(term),
        )
      : professors;

    return [...matched].sort((a, b) => {
      const aInClass = classProfSet.has(a.id) ? 0 : 1;
      const bInClass = classProfSet.has(b.id) ? 0 : 1;
      if (aInClass !== bInClass) return aInClass - bInClass;
      return a.fullName.localeCompare(b.fullName, 'ar');
    });
  }, [professors, search, classProfSet]);

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload: PatchClassInput = { headTeacherProfessorId: selectedId };
      const updated = await classesService.patch(classId, payload);
      onSuccess?.(updated);
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل تعيين الأستاذ الرئيسي للقسم.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-lg p-0 overflow-hidden flex flex-col max-h-[85vh]">
        <DialogHeader className="px-6 py-4 border-b border-border bg-muted/20 shrink-0">
          <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2 pe-6">
            <span>تعيين الأستاذ الرئيسي المنسق</span>
            {classCode && (
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                {formatClassCodeAr(classCode)}
              </span>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs mt-1">
            اختر الأستاذ الرئيسي المنسق لهذا القسم من قائمة الأساتذة، أو انتقل لاستيراد أساتذة جدد.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-4 space-y-3 overflow-y-auto flex-1 min-h-0">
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

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-3.5 h-3.5 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث باسم الأستاذ أو المادة…"
                aria-label="بحث باسم الأستاذ أو المادة"
                className="ps-9 h-9 text-xs"
              />
            </div>

            <Link
              href="/data/professors"
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted transition-colors gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
              <span>استيراد / إدارة الأساتذة</span>
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-muted-foreground text-xs">
              جاري تحميل قائمة الأساتذة…
            </div>
          ) : professors.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-xl border border-dashed border-border bg-muted/20 space-y-3">
              <p className="text-xs text-muted-foreground">
                لا يوجد أساتذة مسجلون حاليًا. قم باستيراد قائمة الأساتذة أولاً لتتمكن من تعيين الأستاذ الرئيسي.
              </p>
              <Link
                href="/data/professors"
                className="inline-flex h-9 items-center justify-center rounded-xl bg-primary text-primary-foreground px-4 text-xs font-semibold hover:bg-primary/90 transition-colors gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>الانتقال إلى صفحة الأساتذة</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-1.5" role="radiogroup" aria-label="قائمة الأساتذة">
              <button
                type="button"
                role="radio"
                aria-checked={selectedId === null}
                onClick={() => setSelectedId(null)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs transition-colors text-start ${
                  selectedId === null
                    ? 'border-slate-900 bg-slate-50 font-semibold text-foreground'
                    : 'border-border bg-background hover:bg-muted/50 text-muted-foreground'
                }`}
              >
                <span className="flex items-center gap-2">
                  <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>بدون أستاذ رئيسي</span>
                </span>
                {selectedId === null && <Check className="w-4 h-4 text-slate-900" aria-hidden="true" />}
              </button>

              {filteredProfessors.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  لا توجد نتائج مطابقة للبحث.
                </p>
              ) : (
                filteredProfessors.map((prof) => {
                  const isSelected = selectedId === prof.id;
                  const teachesClass = classProfSet.has(prof.id);
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedId(prof.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs transition-colors text-start ${
                        isSelected
                          ? 'border-slate-900 bg-slate-50 font-semibold text-foreground'
                          : 'border-border bg-background hover:bg-muted/50 text-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserCheck
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-slate-900' : 'text-muted-foreground'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{prof.fullName}</div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {prof.subjectNameAr || prof.subjectCode}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {teachesClass && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[10px] font-semibold">
                            يدرّس القسم
                          </span>
                        )}
                        {isSelected && <Check className="w-4 h-4 text-slate-900" aria-hidden="true" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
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
            disabled={loading || saving || professors.length === 0}
            onClick={handleSave}
            className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <span>{saving ? 'جاري الحفظ…' : 'حفظ التعيين'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
