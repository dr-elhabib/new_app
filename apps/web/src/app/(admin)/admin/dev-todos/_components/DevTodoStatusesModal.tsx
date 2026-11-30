'use client';

import {
  DEV_TODO_STATUS_COLORS,
  type DevTodoStatusColor,
  type DevTodoStatusView,
  devTodoStatusCreateSchema,
} from '@oriachad/shared';
import { ArrowDown, ArrowUp, Plus, Settings2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDevTodos } from '@/context/dev-todos-context';
import { cn } from '@/lib/utils';
import { STATUS_COLOR_STYLES } from './dev-todo-stages';
import { DEV_TODO_INPUT_CLASS } from './DevTodoPriorityPicker';

export function DevTodoStatusesModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { statuses, createStatus, updateStatus, deleteStatus } = useDevTodos();
  const [newKey, setNewKey] = useState('');
  const [newLabelAr, setNewLabelAr] = useState('');
  const [newColor, setNewColor] = useState<DevTodoStatusColor>('sky');
  const [newIsInitial, setNewIsInitial] = useState(false);
  const [newIsTerminal, setNewIsTerminal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = devTodoStatusCreateSchema.safeParse({
      key: newKey,
      labelAr: newLabelAr,
      color: newColor,
      isInitial: newIsInitial,
      isTerminal: newIsTerminal,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'يرجى التحقق من البيانات المدخلة.');
      return;
    }
    setBusy(true);
    try {
      await createStatus(parsed.data);
      setNewKey('');
      setNewLabelAr('');
      setNewColor('sky');
      setNewIsInitial(false);
      setNewIsTerminal(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة الحالة.');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= statuses.length) return;
    const current = statuses[index]!;
    const neighbor = statuses[targetIndex]!;
    setBusy(true);
    setError(null);
    try {
      await Promise.all([
        updateStatus(current.id, { position: neighbor.position }),
        updateStatus(neighbor.id, { position: current.position }),
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر إعادة ترتيب الحالات.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (status: DevTodoStatusView, patch: Partial<DevTodoStatusView>) => {
    setBusy(true);
    setError(null);
    try {
      await updateStatus(status.id, patch);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الحالة.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (status: DevTodoStatusView) => {
    setBusy(true);
    setError(null);
    try {
      await deleteStatus(status.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'لا يمكن حذف حالة مستخدمة في مهام حالية.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0 gap-0">
        <div dir="rtl" className="p-6 space-y-5">
          <DialogHeader className="text-start">
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Settings2 className="size-4 text-primary" aria-hidden="true" />
              <span>تخصيص حالات التطوير</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              أضف حالات جديدة أو عدّل أسماء وألوان وترتيب مراحل لوحة التطوير.
            </DialogDescription>
          </DialogHeader>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
              {error}
            </p>
          )}

          <div className="space-y-2">
            {statuses.map((s, idx) => {
              const style = STATUS_COLOR_STYLES[s.color] ?? STATUS_COLOR_STYLES.slate;
              return (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5"
                >
                  <span className={cn('size-3 rounded-full shrink-0', style.dotClass)} />
                  <input
                    type="text"
                    aria-label={`اسم الحالة ${s.key}`}
                    defaultValue={s.labelAr}
                    onBlur={(e) => {
                      const val = e.target.value.trim();
                      if (val && val !== s.labelAr) void handleUpdate(s, { labelAr: val });
                    }}
                    className="h-8 flex-1 min-w-[140px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                  />
                  <span dir="ltr" className="font-mono text-[11px] text-slate-500 px-1.5">
                    {s.key}
                  </span>
                  <select
                    aria-label={`لون الحالة ${s.key}`}
                    value={s.color}
                    disabled={busy}
                    onChange={(e) =>
                      void handleUpdate(s, { color: e.target.value as DevTodoStatusColor })
                    }
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  >
                    {DEV_TODO_STATUS_COLORS.map((c) => (
                      <option key={c} value={c}>
                        {STATUS_COLOR_STYLES[c].labelAr}
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={s.isTerminal}
                      disabled={busy}
                      onChange={(e) => void handleUpdate(s, { isTerminal: e.target.checked })}
                    />
                    <span>نهائية</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      aria-label="تحريك لأعلى"
                      className="size-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === statuses.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      aria-label="تحريك لأسفل"
                      className="size-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || statuses.length <= 1}
                      onClick={() => void handleDelete(s)}
                      aria-label={`حذف ${s.labelAr}`}
                      className="size-7 rounded-lg border border-rose-200 bg-white flex items-center justify-center text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAdd} className="rounded-xl border border-dashed border-slate-300 bg-white p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-800">إضافة حالة جديدة</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                placeholder="اسم الحالة (مثال: قيد الاختبار)"
                value={newLabelAr}
                onChange={(e) => setNewLabelAr(e.target.value)}
                className={DEV_TODO_INPUT_CLASS}
              />
              <input
                type="text"
                required
                dir="ltr"
                placeholder="المفتاح (مثال: qa_review)"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value.toLowerCase())}
                className={cn(DEV_TODO_INPUT_CLASS, 'font-mono')}
              />
              <select
                value={newColor}
                onChange={(e) => setNewColor(e.target.value as DevTodoStatusColor)}
                className={DEV_TODO_INPUT_CLASS}
              >
                {DEV_TODO_STATUS_COLORS.map((c) => (
                  <option key={c} value={c}>
                    {STATUS_COLOR_STYLES[c].labelAr}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsInitial}
                    onChange={(e) => setNewIsInitial(e.target.checked)}
                  />
                  <span>حالة ابتدائية</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsTerminal}
                    onChange={(e) => setNewIsTerminal(e.target.checked)}
                  />
                  <span>حالة نهائية (نشر)</span>
                </label>
              </div>
              <Button type="submit" size="sm" disabled={busy} className="gap-1.5 rounded-xl">
                <Plus className="size-3.5" aria-hidden="true" />
                <span>إضافة حالة</span>
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
