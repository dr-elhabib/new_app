'use client';

import type { ReactNode } from 'react';
import { ArrowUpLeft, FileText, Globe, X } from 'lucide-react';
import { isPdfResource } from './resource-guidance';

export interface SupportCategoryCardItem {
  id: number;
  nameAr: string;
  subtitle: string;
  url?: string | null;
  fileType?: string | null;
  badgeText?: string | null;
}

export interface SupportCategoryTheme {
  border: string;
  headerBorder: string;
  badgeBg: string;
  addBtnColor: string;
  hoverBorder: string;
  hoverBg: string;
  hoverText: string;
  iconBg: string;
  urlText: string;
  checkedBorder: string;
  checkboxColor: string;
  tagBg: string;
}

interface SupportCategoryCardProps {
  title: string;
  icon: ReactNode;
  theme: SupportCategoryTheme;
  activeDisplayMode: 'PREP' | 'ACTIVE';
  activeHeaderHint: string;
  emptyActiveText: string;
  emptyPrepText: string;
  items: SupportCategoryCardItem[];
  selectedIds: string[];
  isReadonly: boolean;
  supportsUrl?: boolean;
  onToggle: (id: number) => void;
  onRemove?: (id: number) => void;
  onAdd?: () => void;
  onPreview: (id: number) => void;
}

export function SupportCategoryCard({
  title,
  icon,
  theme,
  activeDisplayMode,
  activeHeaderHint,
  emptyActiveText,
  emptyPrepText,
  items,
  selectedIds,
  isReadonly,
  supportsUrl = false,
  onToggle,
  onRemove,
  onAdd,
  onPreview,
}: SupportCategoryCardProps) {
  const isChecked = (id: number) => selectedIds.includes(String(id));
  const activeItems = items.filter((item) => isChecked(item.id));

  return (
    <div className={`rounded-2xl border ${theme.border} bg-white p-4 space-y-3 shadow-xs`}>
      <div className={`flex items-center justify-between border-b ${theme.headerBorder} pb-2.5`}>
        <div className="flex items-center gap-2">
          {icon}
          <h4 className="text-xs font-bold text-slate-900">{title}</h4>
          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${theme.badgeBg}`}>
            {activeDisplayMode === 'ACTIVE'
              ? `(${activeItems.length} محدد)`
              : `(${items.length} متاح)`}
          </span>
        </div>
        {activeDisplayMode === 'ACTIVE' ? (
          <span className="text-[11px] font-medium text-slate-400">{activeHeaderHint}</span>
        ) : onAdd ? (
          <button
            type="button"
            onClick={onAdd}
            className={`text-xs font-bold hover:underline cursor-pointer ${theme.addBtnColor}`}
          >
            + إضافة
          </button>
        ) : null}
      </div>

      <div className="space-y-2.5">
        {activeDisplayMode === 'ACTIVE' ? (
          activeItems.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              {emptyActiveText}
            </div>
          ) : (
            activeItems.map((item) => {
              const isPdf = supportsUrl ? isPdfResource(item.fileType, item.url) : false;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => onPreview(item.id)}
                  className={`w-full text-start group flex items-center justify-between p-3 rounded-2xl border transition-colors ${
                    !supportsUrl || item.url
                      ? `border-slate-200/90 ${theme.hoverBorder} bg-white ${theme.hoverBg} cursor-pointer shadow-2xs`
                      : 'border-slate-200 bg-white cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {supportsUrl ? (
                      <div
                        className={`size-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          isPdf ? 'bg-rose-50 border-rose-100 text-rose-500' : theme.iconBg
                        }`}
                      >
                        {isPdf ? <FileText className="size-5" /> : <Globe className="size-5" />}
                      </div>
                    ) : (
                      <div
                        className={`size-10 rounded-xl flex items-center justify-center shrink-0 border ${theme.iconBg}`}
                      >
                        {icon}
                      </div>
                    )}
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <h5 className={`text-xs font-bold text-slate-900 ${theme.hoverText} transition-colors truncate`}>
                        {item.nameAr}
                      </h5>
                      <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                      {supportsUrl && item.url && (
                        <div
                          className={`text-[10px] font-medium flex items-center gap-1 mt-1 truncate ${theme.urlText}`}
                          dir="ltr"
                        >
                          <span className="font-semibold">{isPdf ? 'فتح الملف' : 'الانتقال للصفحة'}</span>
                          <ArrowUpLeft className="size-3 shrink-0" />
                          <span className="text-slate-400 truncate">{item.url}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  {(item.badgeText || supportsUrl) && (
                    <div className="shrink-0 ms-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          supportsUrl && isPdf
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : theme.tagBg
                        }`}
                      >
                        {item.badgeText || (isPdf ? 'PDF' : 'صفحة تفاعلية')}
                      </span>
                    </div>
                  )}
                </button>
              );
            })
          )
        ) : items.length === 0 ? (
          <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
            {emptyPrepText}
          </div>
        ) : (
          items.map((item) => {
            const checked = isChecked(item.id);
            const isPdf = supportsUrl ? isPdfResource(item.fileType, item.url) : false;
            return (
              <label
                key={item.id}
                className={`group flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                  checked ? theme.checkedBorder : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {(item.badgeText || supportsUrl) && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                          supportsUrl && isPdf
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : theme.tagBg
                        }`}
                      >
                        {item.badgeText || (isPdf ? 'PDF' : 'صفحة')}
                      </span>
                    )}
                    <span className={`font-semibold text-slate-800 ${theme.hoverText} transition-colors`}>
                      {item.nameAr}
                    </span>
                  </div>
                  {supportsUrl && item.url && (
                    <span className="text-[10px] text-slate-400 font-mono block truncate" dir="ltr">
                      {item.url}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 ms-2">
                  {onRemove && !isReadonly && (
                    <button
                      type="button"
                      title="إزالة من القائمة"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onRemove(item.id);
                      }}
                      className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isReadonly}
                    onChange={() => onToggle(item.id)}
                    className={`size-4 rounded border-slate-300 cursor-pointer ${theme.checkboxColor}`}
                  />
                </div>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}
