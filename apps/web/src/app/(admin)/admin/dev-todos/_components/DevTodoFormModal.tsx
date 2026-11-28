'use client';

import {
  DEV_TODO_PRIORITIES,
  DEV_TODO_TYPES,
  type DevTodoDetailView,
  type DevTodoPriority,
  type DevTodoType,
  devTodoCreateSchema,
  devTodoUpdateSchema,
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
import { DEV_TODO_PRIORITY_MAP, DEV_TODO_TYPE_MAP } from './dev-todo-stages';

interface FormState {
  title: string;
  description: string;
  type: DevTodoType;
  priority: DevTodoPriority;
  initialStatus: 'draft' | 'reported';
}

function initialFormState(todo: DevTodoDetailView | null): FormState {
  if (!todo) {
    return {
      title: '',
      description: '',
      type: 'feature',
      priority: 'medium',
      initialStatus: 'reported',
    };
  }
  return {
    title: todo.title,
    description: todo.description ?? '',
    type: todo.type,
    priority: todo.priority,
    initialStatus: 'reported',
  };
}

export interface DevTodoFormModalProps {
  open: boolean;
  onClose: () => void;
  todo?: DevTodoDetailView | null;
  onSuccess?: () => void;
}

/** Self-contained modal for creating or editing a development cycle item. */
export function DevTodoFormModal({
  open,
  onClose,
  todo = null,
  onSuccess,
}: DevTodoFormModalProps) {
  const { createTodo, updateTodo } = useDevTodos();
  const [form, setForm] = useState<FormState>(() => initialFormState(todo));
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(initialFormState(todo));
      setValidationError(null);
    }
  }, [open, todo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (todo) {
      const parsed = devTodoUpdateSchema.safeParse({
        title: form.title,
        description: form.description.trim() || null,
        type: form.type,
        priority: form.priority,
      });
      if (!parsed.success) {
        setValidationError(parsed.error.issues[0]?.message ?? 'يرجى التحقق من الحقول المدخلة.');
        return;
      }
      setSaving(true);
      try {
        await updateTodo(todo.id, parsed.data);
        onSuccess?.();
        onClose();
      } catch (err: unknown) {
        setValidationError(err instanceof Error ? err.message : 'تعذر حفظ التعديلات.');
      } finally {
        setSaving(false);
      }
      return;
    }

    const parsed = devTodoCreateSchema.safeParse({
      title: form.title,
      description: form.description.trim() || null,
      type: form.type,
      priority: form.priority,
      initialStatus: form.initialStatus,
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'يرجى التحقق من الحقول المدخلة.');
      return;
    }

    setSaving(true);
    try {
      await createTodo(parsed.data);
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : 'تعذر إنشاء العنصر.');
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
            <DialogTitle>{todo ? 'تعديل عنصر التطوير' : 'إضافة مهمة أو خطأ جديد'}</DialogTitle>
            <DialogDescription>
              {todo
                ? 'حدّث بيانات المهمة أو أولويتها.'
                : 'سجّل ميزة جديدة أو خطأ برمجياً لتتبعه عبر مراحل التطوير.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="dev-todo-title" className="block text-xs font-semibold text-slate-700">
                العنوان *
              </label>
              <input
                id="dev-todo-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="مثال: إضافة تصدير PDF للتقارير"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="dev-todo-type" className="block text-xs font-semibold text-slate-700">
                  النوع
                </label>
                <select
                  id="dev-todo-type"
                  value={form.type}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, type: e.target.value as DevTodoType }))
                  }
                  className={inputClass}
                >
                  {DEV_TODO_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {DEV_TODO_TYPE_MAP[type].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dev-todo-priority"
                  className="block text-xs font-semibold text-slate-700"
                >
                  الأولوية
                </label>
                <select
                  id="dev-todo-priority"
                  value={form.priority}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, priority: e.target.value as DevTodoPriority }))
                  }
                  className={inputClass}
                >
                  {DEV_TODO_PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {DEV_TODO_PRIORITY_MAP[priority].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!todo && (
              <div className="space-y-1.5">
                <label
                  htmlFor="dev-todo-initial-status"
                  className="block text-xs font-semibold text-slate-700"
                >
                  المرحلة الابتدائية
                </label>
                <select
                  id="dev-todo-initial-status"
                  value={form.initialStatus}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      initialStatus: e.target.value as 'draft' | 'reported',
                    }))
                  }
                  className={inputClass}
                >
                  <option value="reported">مُبلّغ عنه</option>
                  <option value="draft">مسودة</option>
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="dev-todo-description"
                className="block text-xs font-semibold text-slate-700"
              >
                الوصف والتفاصيل
              </label>
              <textarea
                id="dev-todo-description"
                rows={4}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="اشرح المطلوب أو خطوات إعادة إنتاج المشكلة…"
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
              <Button type="submit" disabled={saving}>
                {saving ? 'جاري الحفظ…' : 'حفظ'}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
