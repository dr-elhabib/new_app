'use client';

import { type DevTodoPriority, devTodoSpawnBugSchema } from '@oriachad/shared';
import { AlertCircle, Bug, Link2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDevTodos } from '@/context/dev-todos-context';
import {
  DEV_TODO_INPUT_CLASS,
  DEV_TODO_TEXTAREA_CLASS,
  DevTodoPriorityPicker,
} from './DevTodoPriorityPicker';

export interface SpawnBugModalProps {
  open: boolean;
  onClose: () => void;
  parentTodo: { id: number; title: string } | null;
  onSuccess?: () => void;
}

/** Self-contained modal for spawning a linked bug from an existing dev-todo item. */
export function SpawnBugModal({
  open,
  onClose,
  parentTodo,
  onSuccess,
}: SpawnBugModalProps) {
  const { spawnBug } = useDevTodos();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<DevTodoPriority>('high');
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle('');
      setDescription('');
      setPriority('high');
      setValidationError(null);
    }
  }, [open, parentTodo?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentTodo) return;
    setValidationError(null);

    const parsed = devTodoSpawnBugSchema.safeParse({
      title,
      description: description.trim() || null,
      priority,
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'يرجى التحقق من الحقول المدخلة.');
      return;
    }

    setSaving(true);
    try {
      await spawnBug(parentTodo.id, parsed.data);
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : 'تعذر تسجيل الخطأ المرتبط.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent side="center" className="max-w-xl rounded-2xl p-6">
        <div dir="rtl" className="space-y-5">
          <DialogHeader className="pe-8">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700">
                <Bug className="size-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <DialogTitle>إنشاء خطأ مرتبط (Bug)</DialogTitle>
                <DialogDescription>
                  تسجيل خطأ برمجي مرتبط بالعنصر المحدد لتتبعه ومعالجته بشكل مستقل.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {parentTodo && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs">
              <Link2 className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="text-slate-500 shrink-0">مرتبط بـ:</span>
              <span className="font-semibold text-slate-800 truncate">{parentTodo.title}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="spawn-bug-title"
                  className="block text-xs font-semibold text-slate-700"
                >
                  عنوان الخطأ *
                </label>
                <span className="text-[11px] tabular-nums text-slate-400">{title.length}/200</span>
              </div>
              <input
                id="spawn-bug-title"
                type="text"
                required
                autoFocus
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: تعطل التصدير عند وجود أسماء طويلة"
                className={DEV_TODO_INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <span
                id="spawn-bug-priority-label"
                className="block text-xs font-semibold text-slate-700"
              >
                الأولوية
              </span>
              <DevTodoPriorityPicker
                labelId="spawn-bug-priority-label"
                value={priority}
                onChange={setPriority}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="spawn-bug-description"
                className="block text-xs font-semibold text-slate-700"
              >
                وصف الخطأ
              </label>
              <textarea
                id="spawn-bug-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="تفاصيل المشكلة وخطوات إعادة الإنتاج…"
                className={DEV_TODO_TEXTAREA_CLASS}
              />
            </div>

            {validationError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{validationError}</span>
              </div>
            )}

            <DialogFooter className="pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
                إلغاء
              </Button>
              <Button
                type="submit"
                disabled={saving || !parentTodo}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                {saving ? 'جاري التسجيل…' : 'تسجيل الخطأ'}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
