'use client';

import { useEffect, useRef, useState } from 'react';
import { plainText, type FieldBox, type RenderedReportView } from '@oriachad/shared';

export interface PageCanvasProps {
  view: RenderedReportView;
  edited: ReadonlySet<string>;
  activeId: string | null;
  onSelect(id: string): void;
}

function fieldLabel(view: RenderedReportView, field: FieldBox): string {
  const def = view.defaults[field.id];
  const text = def ? plainText(def).trim() : '';
  return text || field.id;
}

export function PageCanvas({ view, edited, activeId, onSelect }: PageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(view.pageSize.w);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [view.pageSize.w]);

  const scale = width / view.pageSize.w;
  const pageHeight = view.pageSize.h * scale;

  return (
    <div ref={containerRef} className="mx-auto flex w-full max-w-[794px] flex-col gap-6">
      {view.pages.map((svg, pageIndex) => {
        const pageNumber = pageIndex + 1;
        const pageFields = view.fields.filter((f) => f.page === pageNumber);
        const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

        return (
          <div
            key={pageNumber}
            className="relative w-full overflow-hidden rounded border border-slate-300 bg-white shadow-sm"
            style={{ height: `${pageHeight}px` }}
          >
            <img
              src={src}
              alt={`الصفحة ${pageNumber}`}
              className="block h-full w-full select-none"
              draggable={false}
            />
            {pageFields.map((field) => {
              const isEdited = edited.has(field.id);
              const isActive = activeId === field.id;
              const insetInlineStart = (view.pageSize.w - field.x - field.w) * scale;
              const top = field.y * scale;
              const boxW = Math.max(field.w * scale, 12);
              const boxH = Math.max(field.h * scale, 12);

              return (
                <button
                  key={field.id}
                  type="button"
                  data-field-id={field.id}
                  data-edited={isEdited ? 'true' : undefined}
                  aria-label={fieldLabel(view, field)}
                  onClick={() => onSelect(field.id)}
                  style={{
                    insetInlineStart: `${insetInlineStart}px`,
                    top: `${top}px`,
                    width: `${boxW}px`,
                    height: `${boxH}px`,
                  }}
                  className={[
                    'absolute rounded-xs transition-colors focus:outline-none focus:ring-2 focus:ring-sky-600',
                    'hover:outline hover:outline-2 hover:outline-sky-500/70',
                    isEdited ? 'ring-1 ring-amber-500 bg-amber-400/10' : '',
                    isActive ? 'outline outline-2 outline-sky-600 bg-sky-500/10' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
