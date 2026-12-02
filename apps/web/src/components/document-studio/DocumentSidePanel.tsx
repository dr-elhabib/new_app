'use client';

import { useState } from 'react';
import { SeparatorHorizontal } from 'lucide-react';
import {
  DEFAULT_DOCUMENT_LAYOUT,
  type FieldBox,
  type DocumentLayoutSettings,
} from '@oriachad/shared';
import type { DocumentSectionDef } from './types';

const Y_LINE_TOLERANCE_PT = 3;

/** Orders fields for RTL Tab navigation: page asc, y asc (3pt tolerance), x desc. */
export function fieldOrder(fields: FieldBox[]): string[] {
  const sorted = [...fields].sort((a, b) => {
    if (a.page !== b.page) return a.page - b.page;
    if (Math.abs(a.y - b.y) > Y_LINE_TOLERANCE_PT) return a.y - b.y;
    return b.x - a.x;
  });
  return [...new Set(sorted.map((f) => f.id))];
}

export interface DocumentChangeItem {
  id: string;
  label: string;
  preview: string;
}

export interface DocumentSidePanelProps {
  open?: boolean;
  sections: readonly DocumentSectionDef[];
  hidden: readonly string[];
  pageBreaksBefore?: Record<string, boolean>;
  layout?: DocumentLayoutSettings;
  changes: DocumentChangeItem[];
  pageCount: number;
  onClose?(): void;
  onToggleSection(id: string): void;
  onTogglePageBreak?(id: string): void;
  onSetAllSections(hidden: string[]): void;
  onLayoutChange?(layout: Partial<DocumentLayoutSettings>): void;
  onScrollToSection(id: string): void;
  onJump(id: string): void;
  onRestore(id: string): void;
  onRestoreAll(): void;
}

export function DocumentSidePanel({
  open = true,
  sections,
  hidden,
  pageBreaksBefore = {},
  layout = DEFAULT_DOCUMENT_LAYOUT,
  changes,
  pageCount,
  onClose,
  onToggleSection,
  onTogglePageBreak,
  onSetAllSections,
  onLayoutChange,
  onScrollToSection,
  onJump,
  onRestore,
  onRestoreAll,
}: DocumentSidePanelProps) {
  const [tab, setTab] = useState<'sections' | 'layout' | 'changes'>('sections');

  const visibleCount = sections.filter((s) => !hidden.includes(s.id)).length;
  const allVisible = visibleCount === sections.length;

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
        />
      )}
      <aside
        aria-hidden={!open}
        className={[
          'flex h-full shrink-0 flex-col justify-between bg-card transition-[width,transform] duration-200',
          open
            ? 'fixed inset-y-0 end-0 z-40 w-[310px] max-w-[85vw] border-s border-border shadow-2xl'
            : 'hidden',
          open
            ? 'lg:static lg:z-10 lg:flex lg:h-full lg:w-[310px] lg:border-s lg:border-border lg:shadow-none'
            : 'lg:static lg:z-10 lg:flex lg:h-full lg:w-0 lg:overflow-hidden lg:border-0 lg:shadow-none',
        ].join(' ')}
      >
        {/* 3-Tab Header */}
        <div role="tablist" aria-label="أدوات المستند" className="grid shrink-0 grid-cols-3 border-b border-[#E5E7EB]">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sections'}
            onClick={() => setTab('sections')}
            className={[
              'flex items-center justify-center gap-1 px-2 py-3 text-[11px] font-semibold transition-colors border-b-2',
              tab === 'sections'
                ? 'border-[#1E3A5F] text-[#1E3A5F] bg-[#EBF2FA]/40'
                : 'border-transparent text-slate-600 hover:bg-slate-50',
            ].join(' ')}
          >
            <span>إظهار الأقسام</span>
            <span className="rounded-full bg-[#EBF2FA] px-1.5 py-0.5 text-[10px] font-bold text-[#1E3A5F] tabular-nums">
              {visibleCount}/{sections.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'layout'}
            onClick={() => setTab('layout')}
            className={[
              'flex items-center justify-center gap-1 px-2 py-3 text-[11px] font-semibold transition-colors border-b-2',
              tab === 'layout'
                ? 'border-[#1E3A5F] text-[#1E3A5F] bg-[#EBF2FA]/40'
                : 'border-transparent text-slate-600 hover:bg-slate-50',
            ].join(' ')}
          >
            <span>التنسيق</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'changes'}
            onClick={() => setTab('changes')}
            className={[
              'flex items-center justify-center gap-1 px-2 py-3 text-[11px] font-semibold transition-colors border-b-2',
              tab === 'changes'
                ? 'border-[#1E3A5F] text-[#1E3A5F] bg-[#EBF2FA]/40'
                : 'border-transparent text-slate-600 hover:bg-slate-50',
            ].join(' ')}
          >
            <span>التعديلات</span>
            <span
              className={[
                'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                changes.length > 0 ? 'bg-[#FFFBEB] text-[#D97706]' : 'bg-slate-100 text-slate-500',
              ].join(' ')}
            >
              {changes.length}
            </span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          {tab === 'sections' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">انقر على اسم القسم للانتقال إليه</span>
                <button
                  type="button"
                  onClick={() => onSetAllSections(allVisible ? sections.map((s) => s.id) : [])}
                  className="font-semibold text-[#1E3A5F] hover:underline"
                >
                  {allVisible ? 'إخفاء الكل' : 'إظهار الكل'}
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                {sections.map((sec, idx) => {
                  const isVisible = !hidden.includes(sec.id);
                  const hasBreak = Boolean(pageBreaksBefore[sec.id]);
                  return (
                    <div
                      key={sec.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] px-3 py-2 hover:bg-slate-50/70"
                    >
                      <button
                        type="button"
                        onClick={() => onScrollToSection(sec.id)}
                        className="min-w-0 flex-1 truncate text-start text-xs font-medium text-slate-800 hover:text-[#1E3A5F]"
                      >
                        {sec.label}
                      </button>

                      {idx > 0 && onTogglePageBreak && (
                        <button
                          type="button"
                          aria-label={`إدراج فاصل صفحة قبل ${sec.label}`}
                          aria-pressed={hasBreak}
                          title="إدراج فاصل صفحة قبله"
                          onClick={() => onTogglePageBreak(sec.id)}
                          className={[
                            'rounded p-1 transition-colors',
                            hasBreak
                              ? 'bg-[#EBF2FA] text-[#1E3A5F]'
                              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700',
                          ].join(' ')}
                        >
                          <SeparatorHorizontal className="size-3.5" aria-hidden="true" />
                        </button>
                      )}

                      <label className="relative inline-flex cursor-pointer items-center">
                        <input
                          type="checkbox"
                          aria-label={sec.label}
                          checked={isVisible}
                          onChange={() => onToggleSection(sec.id)}
                          className="peer sr-only"
                        />
                        <span className="h-5 w-9 rounded-full bg-slate-200 transition-colors peer-checked:bg-[#1E3A5F] peer-focus:ring-2 peer-focus:ring-[#1E3A5F]/30 after:absolute after:top-0.5 after:start-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-2xs after:transition-transform peer-checked:after:translate-x-4 rtl:peer-checked:after:-translate-x-4" />
                      </label>
                    </div>
                  );
                })}
              </div>

              <div className="mt-1 rounded-xl border border-[#E5E7EB] bg-[#F6F5F1] p-2.5 text-xs text-slate-600">
                <p className="mb-0.5 font-semibold text-slate-800">تحرير مباشر على الورقة</p>
                <p className="leading-relaxed">
                  انقر على أي نص أو خلية جدول لتعديلها مباشرة، أو استخدم تبويب التنسيق لتخصيص الخط والهوامش.
                </p>
              </div>
            </div>
          )}

          {tab === 'layout' && (
            <div className="flex flex-col gap-4 text-xs">
              <div>
                <p className="mb-1.5 font-semibold text-slate-800">حجم الخط الأساسي</p>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E5E7EB] bg-[#F6F5F1] p-1">
                  {([
                    { v: 10, label: 'صغير 10pt' },
                    { v: 11, label: 'متوسط 11pt' },
                    { v: 12, label: 'كبير 12pt' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => onLayoutChange?.({ fontSizePt: opt.v })}
                      className={[
                        'rounded-md py-1.5 text-[11px] font-medium transition-colors',
                        layout.fontSizePt === opt.v
                          ? 'bg-white text-[#1E3A5F] font-bold shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900',
                      ].join(' ')}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-semibold text-slate-800">هوامش الصفحة</p>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E5E7EB] bg-[#F6F5F1] p-1">
                  {([
                    { v: 'narrow', label: 'ضيقة' },
                    { v: 'normal', label: 'عادية' },
                    { v: 'wide', label: 'واسعة' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => onLayoutChange?.({ margins: opt.v })}
                      className={[
                        'rounded-md py-1.5 text-[11px] font-medium transition-colors',
                        layout.margins === opt.v
                          ? 'bg-white text-[#1E3A5F] font-bold shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900',
                      ].join(' ')}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-semibold text-slate-800">تباعد الأسطر</p>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E5E7EB] bg-[#F6F5F1] p-1">
                  {([
                    { v: 'compact', label: 'مضغوط' },
                    { v: 'normal', label: 'عادي' },
                    { v: 'relaxed', label: 'مريح' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => onLayoutChange?.({ lineLeading: opt.v })}
                      className={[
                        'rounded-md py-1.5 text-[11px] font-medium transition-colors',
                        layout.lineLeading === opt.v
                          ? 'bg-white text-[#1E3A5F] font-bold shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900',
                      ].join(' ')}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-[#E5E7EB] pt-3">
                <p className="font-semibold text-slate-800">خيارات الغلاف والتذييل</p>
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
                  <span>إظهار شعار المؤسسة</span>
                  <input
                    type="checkbox"
                    checked={layout.showLogo}
                    onChange={(e) => onLayoutChange?.({ showLogo: e.target.checked })}
                    className="h-4 w-4 accent-[#1E3A5F]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2">
                  <span>إظهار ترقيم الصفحات</span>
                  <input
                    type="checkbox"
                    checked={layout.showPageNumbers}
                    onChange={(e) => onLayoutChange?.({ showPageNumbers: e.target.checked })}
                    className="h-4 w-4 accent-[#1E3A5F]"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === 'changes' && (
            <div className="flex flex-col gap-3">
              {changes.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">لا توجد تعديلات بعد.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 tabular-nums">
                      الحقول المعدلة ({changes.length})
                    </span>
                    <button
                      type="button"
                      onClick={onRestoreAll}
                      className="text-xs font-semibold text-[#D97706] hover:underline"
                    >
                      استعادة الكل
                    </button>
                  </div>

                  <ul className="flex flex-col gap-2">
                    {changes.map((c) => (
                      <li
                        key={c.id}
                        className="rounded-lg border border-[#D97706]/30 bg-[#FFFBEB] p-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onJump(c.id)}
                            className="min-w-0 flex-1 text-start"
                          >
                            <p className="truncate text-xs font-semibold text-slate-900 hover:text-[#1E3A5F]">
                              {c.label}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-600">{c.preview}</p>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRestore(c.id)}
                            className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#D97706] hover:bg-amber-100/70"
                          >
                            استعادة
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>

        {/* Inspector Footer */}
        <footer className="flex shrink-0 items-center justify-between border-t border-[#E5E7EB] px-4 py-2.5 text-[11px] font-medium text-slate-500 tabular-nums">
          <span>حجم الورق: A4</span>
          <span>{pageCount} صفحات نشطة</span>
        </footer>
      </aside>
    </>
  );
}
