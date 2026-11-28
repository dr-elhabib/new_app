'use client';

import { type DevTodoCommentView, devTodoCommentCreateSchema } from '@oriachad/shared';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { devTodosService } from '@/services/dev-todos.service';
import { formatDevTodoDateTime } from './dev-todo-stages';

function authorInitials(name: string | null): string {
  if (!name?.trim()) return 'م';
  const parts = name.trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]).join('');
}

export interface DevTodoCommentsSectionProps {
  todoId: number;
  comments: DevTodoCommentView[];
  onUpdated: (detail: Awaited<ReturnType<typeof devTodosService.addComment>>) => void;
  onError: (message: string) => void;
}

/** Discussion comments thread and composer card for the dev-todo detail page. */
export function DevTodoCommentsSection({
  todoId,
  comments,
  onUpdated,
  onError,
}: DevTodoCommentsSectionProps) {
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const submitComment = async () => {
    const parsed = devTodoCommentCreateSchema.safeParse({ body });
    if (!parsed.success) {
      onError(parsed.error.issues[0]?.message ?? 'يرجى كتابة نص التعليق قبل الإرسال.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await devTodosService.addComment(todoId, parsed.data);
      setBody('');
      onUpdated(updated);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'تعذر إضافة التعليق.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitComment();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && body.trim() && !submitting) {
      e.preventDefault();
      void submitComment();
    }
  };

  const handleDelete = async (commentId: number) => {
    setDeletingId(commentId);
    try {
      const updated = await devTodosService.removeComment(todoId, commentId);
      onUpdated(updated);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'تعذر حذف التعليق.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-label="المناقشة والتعليقات"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="size-4 text-slate-500" aria-hidden="true" />
          <h3 className="text-xs font-bold text-slate-800">المناقشة والتعليقات</h3>
          <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 tabular-nums">
            {comments.length}
          </span>
        </div>
        <span className="text-[11px] text-slate-400">
          اضغط{' '}
          <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
            Ctrl+Enter
          </kbd>{' '}
          للإرسال السريع
        </span>
      </div>

      {comments.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-4 text-center text-xs text-slate-400">
          لا توجد تعليقات بعد. ابدأ النقاش حول هذا العنصر أدناه.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary"
                    aria-hidden="true"
                  >
                    {authorInitials(comment.authorName)}
                  </span>
                  <span className="text-xs font-semibold text-slate-800 truncate">
                    {comment.authorName ?? 'مشرف'}
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {formatDevTodoDateTime(comment.createdAt)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={deletingId === comment.id}
                  onClick={() => void handleDelete(comment.id)}
                  aria-label="حذف التعليق"
                  className="inline-flex size-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 transition-colors"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap ps-8">
                {comment.body}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5"
      >
        <label htmlFor="dev-todo-comment-input" className="sr-only">
          إضافة تعليق
        </label>
        <textarea
          id="dev-todo-comment-input"
          rows={3}
          maxLength={5000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="أضف تعليقاً أو ملاحظة للمناقشة مع الفريق…"
          className="w-full rounded-xl border border-input bg-white p-3 text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-y"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="submit"
            size="sm"
            disabled={submitting || !body.trim()}
            className="h-8 gap-1.5 rounded-xl text-xs"
          >
            <Send className="size-3.5" aria-hidden="true" />
            <span>{submitting ? 'جاري الإرسال…' : 'إرسال التعليق'}</span>
          </Button>
          <span className="text-[11px] text-slate-400">يتم تسجيل اسمك وتوقيت التعليق تلقائياً</span>
        </div>
      </form>
    </section>
  );
}
