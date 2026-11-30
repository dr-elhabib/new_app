'use client';

import {
  type DevTodoDetailView,
  type DevTodoStatus,
} from '@oriachad/shared';
import {
  ArrowLeft,
  ArrowRight,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { DevTodosProvider, useDevTodos } from '@/context/dev-todos-context';
import { getTransitionTargets, resolveStageMeta } from '../_components/dev-todo-stages';
import {
  DevTodoDetailContent,
  useDevTodoDetail,
} from '../_components/DevTodoDetailContent';
import { DevTodoFormModal } from '../_components/DevTodoFormModal';

function DevTodoDetailPageContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { transitionTodo, statuses, refreshStatuses } = useDevTodos();

  useEffect(() => {
    void refreshStatuses().catch(() => {});
  }, [refreshStatuses]);
  const parsedId = Number(params.id);
  const validId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

  const [refreshKey, setRefreshKey] = useState(0);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<DevTodoDetailView | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [transitionNote, setTransitionNote] = useState('');
  const [transitioning, setTransitioning] = useState(false);
  const [alertMessage, setAlertMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const menuRef = useRef<HTMLDivElement | null>(null);

  const { detail, setDetail, loading, error, setError, reloadDetail } = useDevTodoDetail(
    validId,
    validId !== null,
    refreshKey,
  );

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const legalTargets = detail ? getTransitionTargets(detail.status, statuses) : [];
  const primaryTarget = legalTargets[0] ?? null;
  const secondaryTargets = legalTargets.slice(1);

  const handleTransition = async (toStatus: DevTodoStatus) => {
    if (!detail) return;
    setTransitioning(true);
    setError(null);
    try {
      const updated = await transitionTodo(detail.id, {
        toStatus,
        note: transitionNote.trim() || null,
      });
      setDetail(updated);
      setTransitionNote('');
      setMenuOpen(false);
      setAlertMessage({
        type: 'ok',
        text: `تم نقل العنصر إلى مرحلة "${resolveStageMeta(toStatus, statuses).label}".`,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير المرحلة.');
    } finally {
      setTransitioning(false);
    }
  };

  const pageTitle = detail
    ? detail.title
    : validId !== null
      ? `عنصر تطوير #${validId}`
      : 'معرّف غير صالح';

  return (
    <ListPage>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <nav aria-label="مسار التنقل" className="flex items-center gap-1.5 text-xs text-slate-500">
            <Link href="/admin" className="hover:text-slate-900 transition-colors">
              الإدارة
            </Link>
            <span>/</span>
            <Link href="/admin/dev-todos" className="hover:text-slate-900 transition-colors">
              تتبع التطوير والأخطاء
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">
              {validId !== null ? `#${validId}` : 'غير صالح'}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 truncate">
              {pageTitle}
            </h1>
            {validId !== null && (
              <span className="rounded-md bg-slate-200/80 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                #{validId}
              </span>
            )}
          </div>

          <div>
            <Link
              href="/admin/dev-todos"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
            >
              <ArrowRight className="size-3.5" aria-hidden="true" />
              <span>العودة إلى القائمة</span>
            </Link>
          </div>
        </div>

        {detail && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {primaryTarget && (
              <Button
                type="button"
                size="sm"
                disabled={transitioning}
                onClick={() => void handleTransition(primaryTarget)}
                className="h-9 gap-1.5 rounded-xl px-4"
              >
                <span>
                  {transitioning
                    ? 'جاري النقل…'
                    : `نقل إلى ${resolveStageMeta(primaryTarget, statuses).label}`}
                </span>
                <ArrowLeft className="size-3.5" aria-hidden="true" />
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingTodo(detail);
                setEditModalOpen(true);
              }}
              className="h-9 gap-1.5 rounded-xl bg-white"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>تعديل</span>
            </Button>

            <div className="relative" ref={menuRef}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="المزيد من الإجراءات"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="h-9 w-9 p-0 rounded-xl bg-white"
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </Button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute end-0 top-11 z-40 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-dropdown space-y-2.5"
                >
                  <div className="space-y-1.5">
                    <label
                      htmlFor="transition-note"
                      className="block text-[11px] font-semibold text-slate-600"
                    >
                      ملاحظة الانتقال (اختياري)
                    </label>
                    <input
                      id="transition-note"
                      type="text"
                      value={transitionNote}
                      onChange={(e) => setTransitionNote(e.target.value)}
                      placeholder="سبب التغيير أو ملاحظة للفريق…"
                      className="w-full h-8 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  {secondaryTargets.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-slate-100">
                      {secondaryTargets.map((target) => (
                        <button
                          key={target}
                          type="button"
                          role="menuitem"
                          disabled={transitioning}
                          onClick={() => void handleTransition(target)}
                          className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors text-start"
                        >
                          <RotateCcw className="size-3.5 text-slate-400" aria-hidden="true" />
                          <span>نقل إلى {resolveStageMeta(target, statuses).label}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDeleteOpen(true);
                      }}
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors text-start"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      <span>حذف العنصر</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ListPage.Alert message={alertMessage} onDismiss={() => setAlertMessage(null)} />

      {validId === null ? (
        <ListPage.Card className="p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-red-600">معرّف عنصر التطوير غير صالح.</p>
          <Button asChild variant="outline" size="sm" className="rounded-xl">
            <Link href="/admin/dev-todos">العودة إلى تتبع التطوير والأخطاء</Link>
          </Button>
        </ListPage.Card>
      ) : (
        <DevTodoDetailContent
          detail={detail}
          loading={loading}
          error={error}
          confirmDeleteOpen={confirmDeleteOpen}
          onConfirmDeleteOpenChange={setConfirmDeleteOpen}
          onDetailUpdated={(updated) => {
            setDetail(updated);
          }}
          onError={setError}
          onReload={reloadDetail}
          onSelectTodo={(id) => router.push(`/admin/dev-todos/${id}`)}
          onEdit={(todo) => {
            setEditingTodo(todo);
            setEditModalOpen(true);
          }}
          onDeleted={() => {
            router.push('/admin/dev-todos');
          }}
        />
      )}

      <DevTodoFormModal
        open={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setEditingTodo(null);
        }}
        todo={editingTodo}
        onSuccess={() => {
          setRefreshKey((prev) => prev + 1);
          setAlertMessage({
            type: 'ok',
            text: 'تم تحديث العنصر بنجاح.',
          });
        }}
      />
    </ListPage>
  );
}

/** Standalone detail page for a single admin development cycle item. */
export default function DevTodoDetailPage() {
  return (
    <DevTodosProvider>
      <DevTodoDetailPageContent />
    </DevTodosProvider>
  );
}
