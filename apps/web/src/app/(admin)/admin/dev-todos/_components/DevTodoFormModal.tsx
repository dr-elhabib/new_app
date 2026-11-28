'use client';

import {
  DEV_TODO_TYPES,
  type DevTodoDetailView,
  type DevTodoPriority,
  type DevTodoType,
  devTodoCreateSchema,
  devTodoUpdateSchema,
} from '@oriachad/shared';
import { AlertCircle, Bug, ListPlus, Pencil, Sparkles } from 'lucide-react';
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
import { cn } from '@/lib/utils';
import { DEV_TODO_TYPE_MAP } from './dev-todo-stages';
import {
  DEV_TODO_INPUT_CLASS,
  DEV_TODO_TEXTAREA_CLASS,
  DevTodoPriorityPicker,
} from './DevTodoPriorityPicker';

interface FormState {
  title: string;
  description: string;
  type: DevTodoType;
  priority: DevTodoPriority;
  initialStatus: 'draft' | 'reported';
}

const INITIAL_STATUS_OPTIONS = [
  {
    value: 'reported' as const,
    label: 'مُبلّغ عنه',
    hint: 'جاهز للمراجعة والمعالجة',
  },
  {
    value: 'draft' as const,
    label: 'مسودة',
    hint: 'حفظ كفكرة قيد الصياغة',
  },
];

function initialFormState(
  todo: DevTodoDetailView | null,
  defaultInitialStatus: 'draft' | 'reported',
): FormState {
  if (!todo) {
    return {
      title: '',
      description: '',
      type: 'feature',
      priority: 'medium',
      initialStatus: defaultInitialStatus,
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
  defaultInitialStatus?: 'draft' | 'reported';
  onSuccess?: () => void;
}

/** Self-contained modal for creating or editing a development cycle item. */
export function DevTodoFormModal({
  open,
  onClose,
  todo = null,
  defaultInitialStatus = 'reported',
  onSuccess,
}: DevTodoFormModalProps) {
  const { createTodo, updateTodo } = useDevTodos();
  const [form, setForm] = useState<FormState>(() => initialFormState(todo, defaultInitialStatus));
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(initialFormState(todo, defaultInitialStatus));
      setValidationError(null);
    }
  }, [open, todo, defaultInitialStatus]);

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
              <div
                className={cn(
                  'flex size-10 shrink-0 items-center justify-center rounded-xl border',
                  todo
                    ? 'border-sky-200 bg-sky-50 text-sky-700'
                    : 'border-primary/20 bg-primary/10 text-primary',
                )}
              >
                {todo ? (
                  <Pencil className="size-4" aria-hidden="true" />
                ) : (
                  <ListPlus className="size-5" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1">
                <DialogTitle>{todo ? 'تعديل عنصر التطوير' : 'إضافة مهمة أو خطأ جديد'}</DialogTitle>
                <DialogDescription>
                  {todo
                    ? 'حدّث بيانات المهمة أو أولويتها.'
                    : 'سجّل ميزة جديدة أو خطأ برمجياً لتتبعه عبر مراحل التطوير.'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <span id="dev-todo-type-label" className="block text-xs font-semibold text-slate-700">
                النوع
              </span>
              <div
                role="radiogroup"
                aria-labelledby="dev-todo-type-label"
                className="grid grid-cols-2 gap-2.5"
              >
                {DEV_TODO_TYPES.map((type) => {
                  const selected = form.type === type;
                  const meta = DEV_TODO_TYPE_MAP[type];
                  const Icon = type === 'bug' ? Bug : Sparkles;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setForm((prev) => ({ ...prev, type }))}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors',
                        selected
                          ? cn(meta.badgeClass, 'ring-2 ring-primary/20 shadow-xs')
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300',
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="dev-todo-title"
                  className="block text-xs font-semibold text-slate-700"
                >
                  العنوان *
                </label>
                <span className="text-[11px] tabular-nums text-slate-400">
                  {form.title.length}/200
                </span>
              </div>
              <input
                id="dev-todo-title"
                type="text"
                required
                autoFocus
                maxLength={200}
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="مثال: إضافة تصدير PDF للتقارير"
                className={DEV_TODO_INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <span
                id="dev-todo-priority-label"
                className="block text-xs font-semibold text-slate-700"
              >
                الأولوية
              </span>
              <DevTodoPriorityPicker
                labelId="dev-todo-priority-label"
                value={form.priority}
                onChange={(priority) => setForm((prev) => ({ ...prev, priority }))}
              />
            </div>

            {!todo && (
              <div className="space-y-1.5">
                <span
                  id="dev-todo-initial-status-label"
                  className="block text-xs font-semibold text-slate-700"
                >
                  المرحلة الابتدائية
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="dev-todo-initial-status-label"
                  className="grid grid-cols-2 gap-2.5"
                >
                  {INITIAL_STATUS_OPTIONS.map((option) => {
                    const selected = form.initialStatus === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() =>
                          setForm((prev) => ({ ...prev, initialStatus: option.value }))
                        }
                        className={cn(
                          'flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-start transition-colors',
                          selected
                            ? 'border-primary bg-primary/5 text-slate-900 ring-2 ring-primary/20'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                        )}
                      >
                        <span className="text-xs font-semibold">{option.label}</span>
                        <span className="text-[11px] text-slate-500">{option.hint}</span>
                      </button>
                    );
                  })}
                </div>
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
