'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { plainText, type FieldStyle, type RichText } from '@oriachad/shared';
import { documentDraftKey } from '@/lib/document-drafts';
import { downloadBlob, printPdf } from '@/lib/print-pdf';
import { FloatingFormatBar, type ActiveFormatState } from './FloatingFormatBar';
import { PageCanvas } from './PageCanvas';
import { fieldOrder, DocumentSidePanel } from './DocumentSidePanel';
import { StudioToolbar, type StudioMode } from './StudioToolbar';
import type { DocumentStudioProps } from './types';
export type { DocumentSectionDef, DocumentStudioProps, DocumentTableDef } from './types';
import { useRenderedDocument } from './useRenderedDocument';
import { hasAnyEdits, useDocumentEdits } from './useDocumentEdits';
import { useUndoShortcuts } from './useUndoShortcuts';

function formatStylePreview(style: FieldStyle | undefined): string {
  if (!style) return 'تنسيق مخصص';
  const parts: string[] = [];
  if (style.align === 'right') parts.push('محاذاة: يمين');
  else if (style.align === 'center') parts.push('محاذاة: وسط');
  else if (style.align === 'left') parts.push('محاذاة: يسار');
  if (style.fontSizeDelta && style.fontSizeDelta !== 0) {
    parts.push(`حجم الخط: ${style.fontSizeDelta > 0 ? `+${style.fontSizeDelta}` : style.fontSizeDelta}`);
  }
  return parts.join(' • ') || 'تنسيق مخصص';
}

function anchorForField(id: string): DOMRect {
  const el = document.querySelector(`[data-field-id="${CSS.escape(id)}"]`);
  return el ? el.getBoundingClientRect() : new DOMRect(200, 200, 140, 20);
}

/** One studio per document: a new `documentKey` starts from a fresh studio, never from the last one's state. */
export function DocumentStudio(props: DocumentStudioProps) {
  return <DocumentStudioView key={props.documentKey} {...props} />;
}

function DocumentStudioView({
  title,
  subtitle,
  backHref,
  backLabel,
  documentKey,
  userId,
  sections,
  editableTables,
  narrativeSections,
  pdfFilename = 'document.pdf',
  renderView,
  exportPdf,
}: DocumentStudioProps) {
  const { state, dispatch } = useDocumentEdits(userId === null ? null : documentDraftKey(userId, documentKey));
  const [mode, setMode] = useState<StudioMode>('view');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeAnchor, setActiveAnchor] = useState<DOMRect | null>(null);
  const [activeFormats, setActiveFormats] = useState<ActiveFormatState>({
    bold: false,
    italic: false,
    underline: false,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [highlightFields, setHighlightFields] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const stageScrollRef = useRef<HTMLDivElement>(null);
  const formatFnRef = useRef<
    ((cmd: 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList') => void) | null
  >(null);
  const commitFnRef = useRef<(() => void) | null>(null);

  const { view, status, retry } = useRenderedDocument(documentKey, state.edits, renderView);
  const editedIds = useMemo(() => new Set(Object.keys(state.edits.overrides)), [state.edits.overrides]);
  const orderedIds = useMemo(() => (view ? fieldOrder(view.fields) : []), [view]);

  useUndoShortcuts(activeId === null, dispatch);

  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const remeasureAnchor = useCallback(() => {
    if (!activeId) return;
    const next = anchorForField(activeId);
    setActiveAnchor((prev) =>
      prev &&
      prev.top === next.top &&
      prev.left === next.left &&
      prev.width === next.width &&
      prev.height === next.height
        ? prev
        : next,
    );
  }, [activeId]);

  useEffect(() => {
    if (mode !== 'edit' || !activeId) return;
    const stage = stageScrollRef.current;
    const raf = requestAnimationFrame(remeasureAnchor);

    window.addEventListener('resize', remeasureAnchor);
    stage?.addEventListener('scroll', remeasureAnchor, { passive: true });
    stage?.addEventListener('scrollend', remeasureAnchor, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', remeasureAnchor);
      stage?.removeEventListener('scroll', remeasureAnchor);
      stage?.removeEventListener('scrollend', remeasureAnchor);
    };
  }, [mode, activeId, zoom, inspectorOpen, view, remeasureAnchor]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    };
  }, []);

  const selectField = useCallback((id: string, anchor?: DOMRect) => {
    setActiveAnchor(anchor ?? anchorForField(id));
    setActiveId(id);
    if (!anchor) {
      const el = document.querySelector(`[data-field-id="${CSS.escape(id)}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      settleTimerRef.current = setTimeout(() => {
        const settled = anchorForField(id);
        setActiveAnchor(settled);
      }, 350);
    }
  }, []);

  const handleCommit = useCallback(
    (id: string, value: RichText) => {
      dispatch({ type: 'apply', id, value });
      setActiveId(null);
      setActiveAnchor(null);
    },
    [dispatch],
  );

  const handleNavigate = useCallback(
    (dir: 1 | -1, id: string, value: RichText) => {
      dispatch({ type: 'apply', id, value });
      if (orderedIds.length === 0) {
        setActiveId(null);
        setActiveAnchor(null);
        return;
      }
      const idx = orderedIds.indexOf(id);
      const next = orderedIds[(idx + dir + orderedIds.length) % orderedIds.length];
      if (next) {
        requestAnimationFrame(() => selectField(next));
      }
    },
    [dispatch, orderedIds, selectField],
  );

  const scrollToPage = useCallback((page: number) => {
    setCurrentPage(page);
    const el = document.querySelector(`[data-page-number="${page}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, []);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      const sec = sections.find((s) => s.id === sectionId);
      if (!sec?.anchorFieldId) return;
      const el = document.querySelector(`[data-field-id="${CSS.escape(sec.anchorFieldId)}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    },
    [sections],
  );

  const handleDownload = async () => {
    setBusy(true);
    setActionError(null);
    try {
      downloadBlob(await exportPdf(state.edits), pdfFilename);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تجهيز التقرير.');
    } finally {
      setBusy(false);
    }
  };

  const handlePrint = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const blob = await exportPdf(state.edits);
      await printPdf(blob);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تجهيز التقرير.');
    } finally {
      setBusy(false);
    }
  };

  if (status === 'loading' && !view) {
    return (
      <div dir="rtl" className="flex h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-4rem)] items-center justify-center bg-[#F6F5F1] p-12">
        <p className="text-sm font-medium text-slate-600">جارٍ تحديث الصفحات…</p>
      </div>
    );
  }

  if (status === 'error' && !view) {
    return (
      <div dir="rtl" className="flex h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-4rem)] flex-col items-center justify-center gap-3 bg-[#F6F5F1] p-12 text-center">
        <p className="text-sm text-destructive">تعذر تجهيز التقرير.</p>
        <button
          type="button"
          onClick={retry}
          className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C49]"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  if (!view) return null;

  const activeField = activeId ? view.fields.find((f) => f.id === activeId) ?? null : null;
  const fieldStyles = state.edits.fieldStyles ?? {};
  const changedIds = Array.from(
    new Set([...Object.keys(state.edits.overrides), ...Object.keys(fieldStyles)]),
  );
  const changes = changedIds.map((id) => {
    const def = view.defaults[id];
    const label = (def ? plainText(def).trim() : '') || id;
    const overrideVal = state.edits.overrides[id];
    const preview = overrideVal
      ? plainText(overrideVal).trim() || '—'
      : formatStylePreview(fieldStyles[id]);
    return { id, label, preview };
  });

  const canReset = hasAnyEdits(state.edits);

  return (
    <div dir="rtl" className="flex h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-4rem)] w-full min-w-0 flex-col overflow-hidden bg-[#F6F5F1] text-slate-900">
      <StudioToolbar
        mode={mode}
        title={title}
        subtitle={subtitle}
        backHref={backHref}
        backLabel={backLabel}
        editCount={changes.length}
        updating={status === 'updating'}
        autoSaved={canReset}
        currentPage={Math.min(currentPage, view.pages.length)}
        totalPages={view.pages.length}
        zoom={zoom}
        highlightFields={highlightFields}
        inspectorOpen={inspectorOpen}
        canUndo={state.past.length > 0}
        canRedo={state.future.length > 0}
        canReset={canReset}
        busy={busy}
        onModeChange={(nextMode) => {
          setMode(nextMode);
          if (nextMode === 'view') {
            setActiveId(null);
            setActiveAnchor(null);
          }
        }}
        onPageChange={scrollToPage}
        onZoomChange={setZoom}
        onToggleHighlight={() => setHighlightFields((v) => !v)}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        onUndo={() => dispatch({ type: 'undo' })}
        onRedo={() => dispatch({ type: 'redo' })}
        onResetAll={() => dispatch({ type: 'restoreAll' })}
        onDownload={() => void handleDownload()}
        onPrint={() => void handlePrint()}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-row overflow-hidden">
        <div ref={stageScrollRef} className="relative h-full min-w-0 flex-1 overflow-auto bg-[#EAE8E1]">
          {status === 'updating' && (
            <div className="sticky top-0 z-10 h-0.5 w-full bg-[#1E3A5F] animate-pulse" aria-hidden="true" />
          )}
          {status === 'error' && (
            <div
              role="alert"
              className="flex items-center justify-center gap-3 bg-red-50 px-4 py-2 text-xs font-medium text-red-700"
            >
              <span>تعذر تحديث الصفحات.</span>
              <button
                type="button"
                onClick={retry}
                className="rounded-md border border-red-300 bg-white px-2.5 py-1 font-semibold text-red-700 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                إعادة المحاولة
              </button>
            </div>
          )}
          {actionError && (
            <p className="bg-red-50 px-4 py-2 text-center text-xs font-medium text-red-700">{actionError}</p>
          )}
          <PageCanvas
            view={view}
            edited={editedIds}
            overrides={state.edits.overrides}
            fieldStyles={state.edits.fieldStyles}
            sections={sections}
            editableTables={editableTables}
            narrativeSections={narrativeSections}
            customBlocks={state.edits.customBlocks}
            activeId={mode === 'edit' ? activeId : null}
            readOnly={mode === 'view'}
            zoom={zoom}
            highlightFields={highlightFields}
            updating={status === 'updating'}
            onSelect={selectField}
            onCommit={handleCommit}
            onCancel={() => {
              setActiveId(null);
              setActiveAnchor(null);
            }}
            onNavigate={handleNavigate}
            onAddTableRow={(tableId, colCount) => dispatch({ type: 'addTableRow', tableId, colCount })}
            onDeleteTableRow={(tableId, rowKey) => dispatch({ type: 'deleteTableRow', tableId, rowKey })}
            onAddCustomBlock={(sectionId, blockType, content) =>
              dispatch({ type: 'addCustomBlock', sectionId, blockType, content })
            }
            onMoveCustomBlock={(sectionId, blockId, dir) =>
              dispatch({ type: 'moveCustomBlock', sectionId, blockId, dir })
            }
            onDeleteCustomBlock={(sectionId, blockId) =>
              dispatch({ type: 'deleteCustomBlock', sectionId, blockId })
            }
            onToggleSection={(id) => dispatch({ type: 'toggleSection', id })}
            onFormatReady={(exec) => {
              formatFnRef.current = exec;
            }}
            onCommitRefReady={(commit) => {
              commitFnRef.current = commit;
            }}
            onActiveFormatsChange={setActiveFormats}
          />
        </div>

        <DocumentSidePanel
          open={mode === 'edit' && inspectorOpen}
          sections={sections}
          hidden={state.edits.hidden}
          pageBreaksBefore={state.edits.pageBreaksBefore}
          layout={state.edits.layout}
          changes={changes}
          pageCount={view.pages.length}
          onClose={() => setInspectorOpen(false)}
          onToggleSection={(id) => dispatch({ type: 'toggleSection', id })}
          onTogglePageBreak={(id) => dispatch({ type: 'togglePageBreak', id })}
          onSetAllSections={(hidden) => dispatch({ type: 'setAllSections', hidden })}
          onLayoutChange={(layout) => dispatch({ type: 'setLayout', layout })}
          onScrollToSection={scrollToSection}
          onJump={(id) => selectField(id)}
          onRestore={(id) => dispatch({ type: 'restore', id })}
          onRestoreAll={() => dispatch({ type: 'restoreAll' })}
        />
      </div>

      {mode === 'edit' && activeField && activeAnchor && (
        <FloatingFormatBar
          label={(view.defaults[activeField.id] ? plainText(view.defaults[activeField.id]!).trim() : '') || activeField.id}
          capability={activeField.rich}
          anchor={activeAnchor}
          isOverridden={editedIds.has(activeField.id) || Boolean(fieldStyles[activeField.id])}
          activeFormats={activeFormats}
          fieldStyle={state.edits.fieldStyles?.[activeField.id]}
          onFormat={(cmd) => formatFnRef.current?.(cmd)}
          onStyleChange={(style) => dispatch({ type: 'setFieldStyle', id: activeField.id, style })}
          onRestore={() => {
            dispatch({ type: 'restore', id: activeField.id });
            setActiveId(null);
            setActiveAnchor(null);
          }}
          onCommit={() => commitFnRef.current?.()}
        />
      )}
    </div>
  );
}
