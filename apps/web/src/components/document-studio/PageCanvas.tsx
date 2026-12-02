'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { plainText, type CustomDocumentBlock, type FieldBox, type FieldStyle, type RenderedDocumentView, type RichText } from '@oriachad/shared';
import type { ActiveFormatState } from './FloatingFormatBar';
import { OnPageActions } from './OnPageActions';
import { insertPlainText } from './plain-paste';
import { domToRichText, richTextToDom } from './rich-text-dom';
import type { DocumentSectionDef, DocumentTableDef } from './types';

export interface PageCanvasProps {
  view: RenderedDocumentView;
  edited: ReadonlySet<string>;
  overrides: Record<string, RichText>;
  fieldStyles?: Record<string, FieldStyle>;
  sections?: readonly DocumentSectionDef[];
  editableTables?: readonly DocumentTableDef[];
  narrativeSections?: readonly string[];
  customBlocks?: Record<string, CustomDocumentBlock[]>;
  activeId: string | null;
  readOnly?: boolean;
  zoom?: number;
  highlightFields?: boolean;
  updating?: boolean;
  onSelect(id: string, anchor?: DOMRect): void;
  onCommit(id: string, value: RichText): void;
  onCancel(): void;
  onNavigate(dir: 1 | -1, id: string, value: RichText): void;
  onAddTableRow?(tableId: string, colCount: number): void;
  onDeleteTableRow?(tableId: string, rowKey: string): void;
  onAddCustomBlock?(sectionId: string, blockType: CustomDocumentBlock['type'], content: RichText): void;
  onMoveCustomBlock?(sectionId: string, blockId: string, dir: -1 | 1): void;
  onDeleteCustomBlock?(sectionId: string, blockId: string): void;
  onToggleSection?(id: string): void;
  onFormatReady?(exec: (cmd: 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList') => void): void;
  onCommitRefReady?(commit: () => void): void;
  onActiveFormatsChange?(formats: ActiveFormatState): void;
}

const CENTERED_FIELD_PREFIXES = ['cover.ministry', 'cover.education', 'cover.title', 'cover.center', 'cover.period', 'cover.sign.', 'title.main', 'sign.director', 'sign.adviser'];

function isCenteredField(id: string): boolean {
  return CENTERED_FIELD_PREFIXES.some((prefix) => id.startsWith(prefix));
}

function isAllBold(value: RichText): boolean {
  const nonEmpty = value.flatMap((b) => b.runs).filter((r) => r.text.trim().length > 0);
  return nonEmpty.length > 0 && nonEmpty.every((r) => Boolean(r.bold));
}

function fieldLabel(view: RenderedDocumentView, field: FieldBox): string {
  const def = view.defaults[field.id];
  const text = def ? plainText(def).trim() : '';
  return text || field.id;
}

function queryFormats(value: RichText): ActiveFormatState {
  if (typeof document.queryCommandState === 'function') {
    try {
      return {
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
      };
    } catch {
      // jsdom or unsupported environment
    }
  }
  const runs = value.flatMap((b) => b.runs);
  return {
    bold: runs.some((r) => Boolean(r.bold)),
    italic: runs.some((r) => Boolean(r.italic)),
    underline: runs.some((r) => Boolean(r.underline)),
  };
}

interface InlineBoxEditorProps {
  field: FieldBox;
  value: RichText;
  fieldStyle?: FieldStyle;
  scale: number;
  style: React.CSSProperties;
  onCommit(value: RichText): void;
  onCancel(): void;
  onNavigate(dir: 1 | -1, value: RichText): void;
  onFormatReady?(exec: (cmd: 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList') => void): void;
  onCommitRefReady?(commit: () => void): void;
  onActiveFormatsChange?(formats: ActiveFormatState): void;
}

function InlineBoxEditor({
  field,
  value,
  fieldStyle,
  scale,
  style,
  onCommit,
  onCancel,
  onNavigate,
  onFormatReady,
  onCommitRefReady,
  onActiveFormatsChange,
}: InlineBoxEditorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const cancelledRef = useRef(false);
  const latestRef = useRef({ value, onCommit, onFormatReady, onCommitRefReady, onActiveFormatsChange });
  latestRef.current = { value, onCommit, onFormatReady, onCommitRefReady, onActiveFormatsChange };

  const readCurrent = (): RichText => {
    const el = ref.current;
    if (!el) return latestRef.current.value;
    return domToRichText(el, field.rich);
  };

  const syncFormats = () => {
    latestRef.current.onActiveFormatsChange?.(queryFormats(readCurrent()));
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = '';
    el.appendChild(richTextToDom(latestRef.current.value, el.ownerDocument));
    el.focus({ preventScroll: true });
    latestRef.current.onActiveFormatsChange?.(queryFormats(latestRef.current.value));
    latestRef.current.onFormatReady?.((cmd) => {
      el.focus({ preventScroll: true });
      document.execCommand(cmd);
      syncFormats();
    });
    latestRef.current.onCommitRefReady?.(() => {
      latestRef.current.onCommit(domToRichText(el, field.rich));
    });
  }, [field.id, field.rich]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && ['b', 'i', 'u'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      const cmdMap = { b: 'bold', i: 'italic', u: 'underline' } as const;
      const cmd = cmdMap[e.key.toLowerCase() as 'b' | 'i' | 'u'];
      document.execCommand(cmd);
      syncFormats();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelledRef.current = true;
      onCancel();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      cancelledRef.current = true;
      onNavigate(e.shiftKey ? -1 : 1, readCurrent());
      return;
    }
    if (e.key === 'Enter') {
      if (field.rich === 'block' && !(e.ctrlKey || e.metaKey)) return;
      if (e.shiftKey && field.rich === 'block') return;
      e.preventDefault();
      cancelledRef.current = true;
      onCommit(readCurrent());
    }
  };

  const delta = fieldStyle?.fontSizeDelta ?? 0;
  const scaledFontPx = Math.min(Math.max(Math.round((11 + delta) * scale), 9), 20);
  const alignClass =
    fieldStyle?.align === 'center'
      ? 'text-center'
      : fieldStyle?.align === 'left'
        ? 'text-left'
        : fieldStyle?.align === 'right'
          ? 'text-right'
          : isCenteredField(field.id)
            ? 'text-center'
            : 'text-start';
  const weightClass = isAllBold(value) ? 'font-bold' : '';

  return (
    <div
      ref={ref}
      data-field-id={field.id}
      role="textbox"
      aria-label={`تحرير ${field.id}`}
      aria-multiline={field.rich === 'block'}
      contentEditable
      suppressContentEditableWarning
      dir="rtl"
      onInput={syncFormats}
      onKeyUp={syncFormats}
      onMouseUp={syncFormats}
      onKeyDown={handleKeyDown}
      onPaste={(e) => {
        e.preventDefault();
        if (!ref.current) return;
        insertPlainText(ref.current, e.clipboardData.getData('text/plain'), field.rich);
        syncFormats();
      }}
      onBlur={() => {
        if (cancelledRef.current) return;
        onCommit(readCurrent());
      }}
      style={{ ...style, fontSize: `${scaledFontPx}px` }}
      className={`absolute z-20 min-h-5 overflow-visible rounded-xs bg-white px-1 py-0.5 leading-tight text-slate-900 shadow-xs ring-2 ring-[#1E3A5F] focus:outline-none ${alignClass} ${weightClass}`}
    />
  );
}

export function PageCanvas({
  view,
  edited,
  overrides,
  fieldStyles = {},
  sections = [],
  editableTables = [],
  narrativeSections = [],
  customBlocks = {},
  activeId,
  readOnly = false,
  zoom = 100,
  highlightFields = false,
  updating = false,
  onSelect,
  onCommit,
  onCancel,
  onNavigate,
  onAddTableRow,
  onDeleteTableRow,
  onAddCustomBlock,
  onMoveCustomBlock,
  onDeleteCustomBlock,
  onToggleSection,
  onFormatReady,
  onCommitRefReady,
  onActiveFormatsChange,
}: PageCanvasProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState(794);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setAvailableWidth(el.clientWidth);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const targetWidthPx = Math.round((794 * zoom) / 100);
  const sheetWidthPx = zoom <= 100 ? Math.min(availableWidth, targetWidthPx) : targetWidthPx;
  const scale = sheetWidthPx / view.pageSize.w;
  const pageHeight = view.pageSize.h * scale;
  const totalPages = view.pages.length;

  return (
    <div ref={stageRef} className="mx-auto flex w-full flex-col items-center gap-6 p-4 sm:p-6">
      <div
        style={{ width: `${sheetWidthPx}px` }}
        className={[
          'flex shrink-0 flex-col gap-6 transition-opacity duration-200',
          updating ? 'opacity-80' : 'opacity-100',
        ].join(' ')}
      >
        {view.pages.map((svg, pageIndex) => {
          const pageNumber = pageIndex + 1;
          const pageFields = view.fields.filter((f) => f.page === pageNumber);
          const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

          return (
            <div key={pageNumber} data-page-number={pageNumber} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between px-1 text-xs font-medium text-slate-500 tabular-nums">
                <span>
                  الصفحة {pageNumber} من {totalPages}
                </span>
              </div>
              <div
                className="group relative w-full overflow-visible rounded-sm bg-white shadow-[0_4px_20px_rgba(15,23,42,0.08)] ring-1 ring-slate-300/60"
                style={{ height: `${pageHeight}px` }}
              >
                <img
                  src={src}
                  alt={`الصفحة ${pageNumber}`}
                  className="block h-full w-full select-none rounded-sm"
                  draggable={false}
                />
                {!readOnly &&
                  pageFields.map((field, fieldIndex) => {
                  const isEdited = edited.has(field.id);
                  const isActive = activeId === field.id;
                  const label = fieldLabel(view, field);
                  const insetInlineStart = (view.pageSize.w - field.x - field.w) * scale;
                  const top = field.y * scale;
                  const boxW = Math.max(field.w * scale, 24);
                  const boxH = Math.max(field.h * scale, 20);

                  if (isActive) {
                    const activeValue =
                      overrides[field.id] ?? view.defaults[field.id] ?? [{ kind: 'p', runs: [{ text: '' }] }];
                    return (
                      <InlineBoxEditor
                        key={field.id}
                        field={field}
                        value={activeValue}
                        fieldStyle={fieldStyles[field.id]}
                        scale={scale}
                        style={{
                          insetInlineStart: `${insetInlineStart}px`,
                          top: `${top}px`,
                          minWidth: `${boxW}px`,
                          minHeight: `${boxH}px`,
                        }}
                        onCommit={(val) => onCommit(field.id, val)}
                        onCancel={onCancel}
                        onNavigate={(dir, val) => onNavigate(dir, field.id, val)}
                        onFormatReady={onFormatReady}
                        onCommitRefReady={onCommitRefReady}
                        onActiveFormatsChange={onActiveFormatsChange}
                      />
                    );
                  }

                  return (
                    <button
                      key={`${field.id}-${fieldIndex}`}
                      type="button"
                      data-field-id={field.id}
                      data-edited={isEdited ? 'true' : undefined}
                      aria-label={label}
                      onClick={(e) => onSelect(field.id, e.currentTarget.getBoundingClientRect())}
                      style={{
                        insetInlineStart: `${insetInlineStart}px`,
                        top: `${top}px`,
                        width: `${boxW}px`,
                        height: `${boxH}px`,
                        ...(highlightFields && !isEdited
                          ? {
                              border: '1px solid rgba(30, 58, 95, 0.18)',
                              backgroundColor: 'rgba(30, 58, 95, 0.04)',
                            }
                          : {}),
                      }}
                      className={[
                        'absolute cursor-pointer rounded-xs transition-colors focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]',
                        'hover:bg-[#1E3A5F]/10 hover:ring-1 hover:ring-inset hover:ring-[#1E3A5F]/40',
                        highlightFields && !isEdited
                          ? 'bg-[rgba(30,58,95,0.04)] ring-1 ring-inset ring-[rgba(30,58,95,0.18)]'
                          : '',
                        isEdited ? 'bg-transparent ring-1 ring-inset ring-[#1E3A5F]/40' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    />
                  );
                })}
                {!readOnly && onAddTableRow && onDeleteTableRow && onAddCustomBlock && onMoveCustomBlock && onDeleteCustomBlock && (
                  <OnPageActions
                    pageNumber={pageNumber}
                    pageFields={pageFields}
                    pageWidthPt={view.pageSize.w}
                    scale={scale}
                    sections={sections}
                    editableTables={editableTables}
                    narrativeSections={narrativeSections}
                    customBlocks={customBlocks}
                    highlightFields={highlightFields}
                    onAddTableRow={onAddTableRow}
                    onDeleteTableRow={onDeleteTableRow}
                    onAddCustomBlock={onAddCustomBlock}
                    onMoveCustomBlock={onMoveCustomBlock}
                    onDeleteCustomBlock={onDeleteCustomBlock}
                    onHideField={onToggleSection}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
