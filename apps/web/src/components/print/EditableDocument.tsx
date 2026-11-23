'use client';

import type { PrintHeader } from '@oriachad/shared';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import './print.css';

export interface EditableDocumentProps {
  header: PrintHeader;
  children: ReactNode;
}

const TOOLBAR_BTN =
  'inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2';

export function EditableDocument({ header, children }: EditableDocumentProps) {
  const [editing, setEditing] = useState(false);
  const [version, setVersion] = useState(0);
  const bodyRef = useRef<HTMLElement>(null);

  // Apply contentEditable imperatively so React never reconciles over the
  // user's free-form edits. Re-applied on reset (version bump) too.
  useEffect(() => {
    bodyRef.current?.setAttribute('contenteditable', editing ? 'true' : 'false');
  }, [editing, version]);

  const reset = () => {
    setEditing(false);
    setVersion((v) => v + 1);
  };

  return (
    <div
      className="mx-auto w-full max-w-5xl bg-white p-6 print:p-0"
      data-editing={editing ? 'true' : undefined}
    >
      {/* Controls hidden in print */}
      <div data-testid="doc-toolbar" className="no-print mb-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing((e) => !e)}
          className={`${TOOLBAR_BTN} ${
            editing
              ? 'bg-amber-600 text-white hover:bg-amber-700 focus:ring-amber-500'
              : 'bg-slate-600 text-white hover:bg-slate-700 focus:ring-slate-500'
          }`}
        >
          {editing ? 'إنهاء التعديل' : 'تعديل'}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className={`${TOOLBAR_BTN} bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-500`}
        >
          طباعة
        </button>
        <button
          type="button"
          onClick={reset}
          className={`${TOOLBAR_BTN} bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 focus:ring-slate-400`}
        >
          استرجاع
        </button>
      </div>

      {/* The whole document — header and body — is the editable region, so
          every piece of text can be corrected before printing. The body host
          stays mounted (it holds the ref + contentEditable); the inner key
          bump on reset remounts everything, discarding edits. */}
      <main ref={bodyRef} data-testid="doc-body" className="font-arabic">
        <div key={version}>
          {/* Official Ministry Header Block */}
          <header className="mb-6 text-center">
            <p className="text-base font-bold leading-tight">الجمهورية الجزائرية الديمقراطية الشعبية</p>
            <p className="text-sm font-semibold leading-tight">وزارة التربية الوطنية</p>
            <p className="text-sm leading-tight">مديرية التربية لولاية {header.wilaya}</p>

            <div className="mt-4 flex items-center justify-between text-sm font-medium">
              <div className="flex items-center gap-3">
                {header.logoUrl && (
                  <img src={header.logoUrl} alt="شعار المؤسسة" className="h-12 w-12 object-contain" />
                )}
                <span className="text-start">{header.establishmentName}</span>
              </div>
              <span className="text-end">السنة الدراسية: {header.schoolYearLabel}</span>
            </div>

            <h1 className="mt-6 text-center text-lg font-bold underline underline-offset-4">
              {header.documentTitle}
            </h1>
          </header>

          <div className="w-full">{children}</div>
        </div>
      </main>
    </div>
  );
}

export interface DocumentBlockProps {
  children: ReactNode;
  /** Optional short label shown on the hide/restore controls. */
  label?: string;
}

/**
 * Wraps a section of a document so the user can drop it from the printout in
 * edit mode. Hiding toggles a class via the DOM (no React state) so it never
 * triggers a re-render that would wipe the user's typed edits elsewhere.
 */
export function DocumentBlock({ children, label }: DocumentBlockProps) {
  const ref = useRef<HTMLDivElement>(null);

  const hide = () => ref.current?.classList.add('doc-block--hidden');
  const restore = () => ref.current?.classList.remove('doc-block--hidden');

  const suffix = label ? `: ${label}` : '';

  return (
    <div ref={ref} data-doc-block="" className="relative">
      <button
        type="button"
        onClick={hide}
        className="doc-hide-btn no-print absolute -top-3 left-0 z-10 items-center gap-1 rounded-md bg-rose-600 px-2 py-1 text-xs font-medium text-white shadow hover:bg-rose-700"
      >
        {`إخفاء${suffix}`}
      </button>
      <div className="doc-block__content">{children}</div>
      <button
        type="button"
        onClick={restore}
        className="doc-restore-btn no-print items-center gap-1 rounded-md border border-dashed border-slate-400 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
      >
        {`استرجاع القسم${suffix}`}
      </button>
    </div>
  );
}
