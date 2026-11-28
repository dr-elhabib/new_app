'use client';

import {
  DEV_TODO_PRIORITIES,
  type DevTodoPriority,
  devTodoSpawnBugSchema,
} from '@oriachad/shared';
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
import { DEV_TODO_PRIORITY_MAP } from './dev-todo-stages';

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

  const inputClass =
    'w-full h-9 rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent side="center" className="max-w-lg rounded-2xl">
        <div dir="rtl" className="space-y-4">
          <DialogHeader>
            <DialogTitle>إنشاء خطأ مرتبط (Bug)</DialogTitle>
            <DialogDescription>
              {parentTodo
                ? `سيتم ربط هذا الخطأ مباشرة بـ: ${parentTodo.title}`
                : 'تسجيل خطأ برمجي مرتبط بالعنصر المحدد.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="spawn-bug-title" className="block text-xs font-semibold text-slate-700">
                عنوان الخطأ *
              </label>
              <input
                id="spawn-bug-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: تعطل التصدير عند وجود أسماء طويلة"
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="spawn-bug-priority"
                className="block text-xs font-semibold text-slate-700"
              >
                الأولوية
              </label>
              <select
                id="spawn-bug-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as DevTodoPriority)}
                className={inputClass}
              >
                {DEV_TODO_PRIORITIES.map((item) => (
                  <option key={item} value={item}>
                    {DEV_TODO_PRIORITY_MAP[item].label}
                  </option>
                ))}
              </select>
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
                className="w-full rounded-xl border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
              />
            </div>

            {validationError && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {validationError}
              </p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
                إلغاء
              </Button>
              <Button type="submit" disabled={saving || !parentTodo}>
                {saving ? 'جاري التسجيل…' : 'تسجيل الخطأ'}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
