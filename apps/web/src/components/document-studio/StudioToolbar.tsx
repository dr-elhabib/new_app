'use client';

import { Eye, Loader2, PanelLeftClose, PanelLeftOpen, Pencil, Redo2, Undo2 } from 'lucide-react';
import Link from 'next/link';

export type StudioMode = 'view' | 'edit';

export interface StudioToolbarProps {
  mode?: StudioMode;
  title: string;
  subtitle?: string;
  backHref: string;
  backLabel?: string;
  editCount: number;
  updating: boolean;
  autoSaved: boolean;
  currentPage: number;
  totalPages: number;
  zoom: number;
  highlightFields: boolean;
  inspectorOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  canReset: boolean;
  busy: boolean;
  onModeChange?(mode: StudioMode): void;
  onPageChange(page: number): void;
  onZoomChange(zoom: number): void;
  onToggleHighlight(): void;
  onToggleInspector(): void;
  onUndo(): void;
  onRedo(): void;
  onResetAll(): void;
  onDownload(): void;
  onPrint(): void;
}

export function StudioToolbar({
  mode = 'edit',
  title,
  subtitle,
  backHref,
  backLabel = 'العودة',
  editCount,
  updating,
  autoSaved,
  currentPage,
  totalPages,
  zoom,
  highlightFields,
  inspectorOpen,
  canUndo,
  canRedo,
  canReset,
  busy,
  onModeChange,
  onPageChange,
  onZoomChange,
  onToggleHighlight,
  onToggleInspector,
  onUndo,
  onRedo,
  onResetAll,
  onDownload,
  onPrint,
}: StudioToolbarProps) {
  const isEdit = mode === 'edit';
  return (
    <header className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-card/95 px-3 py-2 shadow-2xs backdrop-blur-md sm:px-5">
      {/* RTL Start: Back + Title + Status */}
      <div className="flex items-center gap-3">
        <Link
          href={backHref}
          aria-label={backLabel}
          onClick={() => {
            window.close();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <span>→</span>
          <span className="hidden sm:inline">{backLabel}</span>
        </Link>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-sm font-bold text-foreground sm:text-base">{title}</h1>
            {updating ? (
              <span
                role="status"
                aria-live="polite"
                className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-secondary-foreground"
              >
                جاري التحديث…
              </span>
            ) : editCount === 0 ? (
              <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-medium text-[#10B981]">
                نسخة أصلية
              </span>
            ) : (
              <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-medium text-[#D97706] tabular-nums">
                {editCount} تعديلات مخصصة
              </span>
            )}
            {autoSaved && !updating && (
              <span className="hidden md:inline text-[11px] text-muted-foreground">تم الحفظ تلقائياً</span>
            )}
          </div>
          {subtitle && <p className="truncate text-xs text-muted-foreground tabular-nums">{subtitle}</p>}
        </div>
      </div>

      {/* Center: Unified Studio Controls Pill */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-background px-2 py-1 text-xs text-foreground">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="الصفحة السابقة"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="rounded px-1.5 py-1 transition-colors hover:bg-card disabled:opacity-40"
          >
            ›
          </button>
          <span className="px-1.5 font-medium tabular-nums">
            الصفحة {currentPage} من {Math.max(totalPages, 1)}
          </span>
          <button
            type="button"
            aria-label="الصفحة التالية"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            className="rounded px-1.5 py-1 transition-colors hover:bg-card disabled:opacity-40"
          >
            ‹
          </button>
        </div>

        <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="تصغير"
            disabled={zoom <= 70}
            onClick={() => onZoomChange(Math.max(70, zoom - 10))}
            className="rounded px-1.5 py-1 font-bold transition-colors hover:bg-card disabled:opacity-40"
          >
            −
          </button>
          <button
            type="button"
            aria-label="إعادة ضبط التكبير"
            onClick={() => onZoomChange(100)}
            className="min-w-11 rounded px-1.5 py-1 text-center font-medium tabular-nums transition-colors hover:bg-card"
          >
            {zoom}%
          </button>
          <button
            type="button"
            aria-label="تكبير"
            disabled={zoom >= 120}
            onClick={() => onZoomChange(Math.min(120, zoom + 10))}
            className="rounded px-1.5 py-1 font-bold transition-colors hover:bg-card disabled:opacity-40"
          >
            +
          </button>
        </div>

        {isEdit && (
          <>
            <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
            <button
              type="button"
              aria-pressed={highlightFields}
              onClick={onToggleHighlight}
              className={[
                'rounded-lg px-2.5 py-1 transition-colors',
                highlightFields
                  ? 'bg-white text-[#1E3A5F] font-bold shadow-xs ring-1 ring-[#1E3A5F]/20'
                  : 'font-medium text-muted-foreground hover:bg-card hover:text-foreground',
              ].join(' ')}
            >
              إبراز الحقول
            </button>
          </>
        )}
      </div>

      {/* RTL End: Mode Switch, Edit Tools (when in edit mode), Export PDF, Print */}
      <div className="flex flex-wrap items-center gap-1.5">
        {onModeChange && (
          <div
            role="group"
            aria-label="وضع الاستوديو"
            className="flex items-center rounded-lg border border-border bg-background p-0.5 text-xs"
          >
            <button
              type="button"
              aria-pressed={!isEdit}
              onClick={() => onModeChange('view')}
              className={[
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors',
                !isEdit ? 'bg-white text-[#1E3A5F] font-bold shadow-2xs' : 'text-muted-foreground hover:text-foreground',
              ].join(' ')}
            >
              <Eye className="size-3.5" aria-hidden="true" />
              <span>معاينة</span>
            </button>
            <button
              type="button"
              aria-pressed={isEdit}
              onClick={() => onModeChange('edit')}
              className={[
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors',
                isEdit ? 'bg-white text-[#1E3A5F] font-bold shadow-2xs' : 'text-muted-foreground hover:text-foreground',
              ].join(' ')}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>تعديل</span>
            </button>
          </div>
        )}

        {isEdit && (
          <>
            <button
              type="button"
              aria-pressed={inspectorOpen}
              onClick={onToggleInspector}
              className={[
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                inspectorOpen
                  ? 'border-[#1E3A5F]/25 bg-[#EBF2FA] text-[#1E3A5F]'
                  : 'border-border bg-card text-foreground hover:bg-muted',
              ].join(' ')}
            >
              {inspectorOpen ? (
                <PanelLeftClose className="size-3.5" aria-hidden="true" />
              ) : (
                <PanelLeftOpen className="size-3.5" aria-hidden="true" />
              )}
              <span>الأقسام</span>
            </button>

            <div className="flex items-center rounded-lg border border-border bg-card">
              <button
                type="button"
                aria-label="تراجع"
                disabled={!canUndo || busy}
                onClick={onUndo}
                className="rounded-s-lg px-2 py-1.5 text-foreground transition-colors hover:bg-muted disabled:opacity-40"
              >
                <Undo2 className="size-3.5" aria-hidden="true" />
              </button>
              <span className="h-4 w-px bg-border" aria-hidden="true" />
              <button
                type="button"
                aria-label="إعادة"
                disabled={!canRedo || busy}
                onClick={onRedo}
                className="rounded-e-lg px-2 py-1.5 text-foreground transition-colors hover:bg-muted disabled:opacity-40"
              >
                <Redo2 className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              disabled={!canReset || busy}
              onClick={onResetAll}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-45"
            >
              استعادة
            </button>
          </>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onDownload}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
        >
          {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          <span>تصدير PDF</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onPrint}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground shadow-2xs transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          <span>طباعة المستند</span>
        </button>
      </div>
    </header>
  );
}
