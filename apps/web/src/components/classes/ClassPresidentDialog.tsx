'use client';

import { useEffect, useMemo, useState } from 'react';
import { Award, Check, Search, UserCheck, UserX } from 'lucide-react';
import {
  type ClassDetail,
  type PatchClassInput,
  type StudentRow,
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
import { getInitials } from '@/lib/utils';
import { classesService } from '@/services/classes.service';
import { studentsService } from '@/services/students.service';

export interface ClassPresidentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classId: number;
  classCode?: string;
  currentPresident: { id: number; fullName: string } | null;
  onSuccess?: (updated: ClassDetail) => void;
}

/**
 * Self-contained dialog for assigning or clearing the student president / delegate
 * (مندوب القسم) of a class from its enrolled active students.
 */
export function ClassPresidentDialog({
  open,
  onOpenChange,
  classId,
  classCode,
  currentPresident,
  onSuccess,
}: ClassPresidentDialogProps) {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    setSelectedId(currentPresident?.id ?? null);
    setSearch('');
    setErrorMsg(null);

    let cancelled = false;
    setLoading(true);
    studentsService
      .list({ classId, status: 'ACTIVE', limit: 200 })
      .then((res) => {
        if (!cancelled) {
          setStudents(Array.isArray(res?.items) ? res.items : []);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'فشل تحميل قائمة تلاميذ القسم.');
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
  }, [open, classId, currentPresident?.id]);

  const filteredStudents = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = term
      ? students.filter((s) => s.fullName.toLowerCase().includes(term))
      : students;
    return [...list].sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'));
  }, [students, search]);

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload: PatchClassInput = { presidentStudentId: selectedId };
      const updated = await classesService.patch(classId, payload);
      onSuccess?.(updated);
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل تعيين مندوب القسم.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-lg p-0 overflow-hidden flex flex-col max-h-[85vh]">
        <DialogHeader className="px-6 py-4 border-b border-border bg-muted/20 shrink-0">
          <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2 pe-6">
            <Award className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            <span>تعيين مندوب القسم</span>
            {classCode && (
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                {formatClassCodeAr(classCode)}
              </span>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs mt-1">
            اختر التلميذ الممثل للقسم (مندوب القسم) من بين التلاميذ المسجلين في هذا القسم.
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

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم التلميذ…"
              aria-label="بحث باسم التلميذ"
              className="ps-9 h-9 text-xs"
            />
          </div>

          {loading ? (
            <div className="py-10 text-center text-muted-foreground text-xs">
              جاري تحميل قائمة التلاميذ…
            </div>
          ) : students.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-xl border border-dashed border-border bg-muted/20">
              <p className="text-xs text-muted-foreground">
                لا يوجد تلاميذ مسجلون في هذا القسم حاليًا.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5" role="radiogroup" aria-label="قائمة تلاميذ القسم">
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
                  <span>بدون مندوب قسم</span>
                </span>
                {selectedId === null && <Check className="w-4 h-4 text-slate-900" aria-hidden="true" />}
              </button>

              {filteredStudents.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  لا توجد نتائج مطابقة للبحث.
                </p>
              ) : (
                filteredStudents.map((student) => {
                  const isSelected = selectedId === student.id;
                  return (
                    <button
                      key={student.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedId(student.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs transition-colors text-start ${
                        isSelected
                          ? 'border-slate-900 bg-slate-50 font-semibold text-foreground'
                          : 'border-border bg-background hover:bg-muted/50 text-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                          {getInitials(student.fullName)}
                        </span>
                        <span className="truncate font-semibold">{student.fullName}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isSelected ? (
                          <Check className="w-4 h-4 text-slate-900" aria-hidden="true" />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5 text-muted-foreground/60" aria-hidden="true" />
                        )}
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
            disabled={loading || saving || students.length === 0}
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
