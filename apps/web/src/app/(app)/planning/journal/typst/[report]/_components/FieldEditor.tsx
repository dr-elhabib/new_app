'use client';

import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { FieldBox, RichText } from '@oriachad/shared';
import { domToRichText, richTextToDom } from './rich-text-dom';

export interface FieldEditorProps {
  field: FieldBox;
  value: RichText;
  anchor: DOMRect;
  isOverridden?: boolean;
  onDraft(v: RichText): void;
  onApply(v: RichText): void;
  onCancel(): void;
  onRestore?(): void;
  onNavigate(dir: 1 | -1): void;
}

const DRAFT_DEBOUNCE_MS = 150;

export function FieldEditor({
  field,
  value,
  anchor,
  isOverridden = false,
  onDraft,
  onApply,
  onCancel,
  onRestore,
  onNavigate,
}: FieldEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = '';
    el.appendChild(richTextToDom(value, el.ownerDocument));
    el.focus();
  }, [field.id, value]);

  useEffect(() => {
    return () => {
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, []);

  const readCurrent = (): RichText => {
    const el = editorRef.current;
    if (!el) return value;
    return domToRichText(el, field.rich);
  };

  const handleInput = () => {
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      onDraft(readCurrent());
    }, DRAFT_DEBOUNCE_MS);
  };

  const execFormat = (cmd: 'bold' | 'italic' | 'underline' | 'insertUnorderedList') => {
    editorRef.current?.focus();
    document.execCommand(cmd);
    onDraft(readCurrent());
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
      onCancel();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
      onApply(readCurrent());
      onNavigate(e.shiftKey ? -1 : 1);
      return;
    }
    if (e.key === 'Enter') {
      if (e.shiftKey && field.rich === 'block') return;
      e.preventDefault();
      if (!e.shiftKey) {
        if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
        onApply(readCurrent());
      }
    }
  };

  const top = Math.min(Math.max(anchor.bottom + 8, 12), (typeof window !== 'undefined' ? window.innerHeight : 800) - 220);
  const inlineStart = Math.max(anchor.left, 16);

  return (
    <div
      role="dialog"
      aria-label="تحرير الحقل"
      style={{ top: `${top}px`, left: `${inlineStart}px` }}
      className="fixed z-50 w-80 max-w-[90vw] rounded-lg border border-slate-300 bg-white p-3 shadow-xl"
    >
      <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-slate-200 pb-2">
        <button
          type="button"
          aria-label="عريض"
          onClick={() => execFormat('bold')}
          className="rounded border border-slate-200 px-2 py-0.5 text-xs font-bold hover:bg-slate-100"
        >
          B
        </button>
        <button
          type="button"
          aria-label="مائل"
          onClick={() => execFormat('italic')}
          className="rounded border border-slate-200 px-2 py-0.5 text-xs italic hover:bg-slate-100"
        >
          I
        </button>
        <button
          type="button"
          aria-label="تسطير"
          onClick={() => execFormat('underline')}
          className="rounded border border-slate-200 px-2 py-0.5 text-xs underline hover:bg-slate-100"
        >
          U
        </button>
        {field.rich === 'block' && (
          <button
            type="button"
            aria-label="قائمة نقطية"
            onClick={() => execFormat('insertUnorderedList')}
            className="rounded border border-slate-200 px-2 py-0.5 text-xs hover:bg-slate-100"
          >
            •
          </button>
        )}
        {isOverridden && onRestore && (
          <button
            type="button"
            onClick={onRestore}
            className="ms-auto rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-amber-800 hover:bg-amber-100"
          >
            استرجاع القيمة
          </button>
        )}
      </div>

      <div
        ref={editorRef}
        role="textbox"
        aria-label="محتوى الحقل"
        aria-multiline={field.rich === 'block'}
        contentEditable
        suppressContentEditableWarning
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        dir="rtl"
        className="min-h-16 max-h-48 overflow-y-auto rounded border border-slate-300 p-2 text-sm text-start focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/30"
      />

      <div className="mt-2 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
            onCancel();
          }}
          className="rounded border border-slate-300 px-3 py-1 text-xs text-slate-700 hover:bg-slate-50"
        >
          إلغاء
        </button>
        <button
          type="button"
          onClick={() => {
            if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
            onApply(readCurrent());
          }}
          className="rounded bg-sky-700 px-3 py-1 text-xs font-medium text-white hover:bg-sky-800"
        >
          تطبيق
        </button>
      </div>
    </div>
  );
}
