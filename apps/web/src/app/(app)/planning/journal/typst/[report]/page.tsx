'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { isOfficialReportKind, plainText, type OfficialReportKind, type RichText } from '@oriachad/shared';
import { printPdf } from '@/lib/print-pdf';
import { typstReportService } from '@/services/typst-report.service';
import { FieldEditor } from './_components/FieldEditor';
import { PageCanvas } from './_components/PageCanvas';
import { fieldOrder, ReportSidePanel } from './_components/ReportSidePanel';
import { useRenderedReport } from './_components/useRenderedReport';
import { useReportEdits } from './_components/useReportEdits';

const SECTIONS = ['cover', 'sector', 'information', 'guidance', 'care', 'evaluation', 'free-text', 'signatures'] as const;

function anchorForField(id: string): DOMRect {
  const el = document.querySelector(`[data-field-id="${CSS.escape(id)}"]`);
  return el ? el.getBoundingClientRect() : new DOMRect(100, 100, 120, 20);
}

function TypstReportView({ kind, period }: { kind: OfficialReportKind; period?: string }) {
  const { state, dispatch } = useReportEdits(`${kind}:${period ?? ''}`);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ id: string; value: RichText } | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const { view, status, retry } = useRenderedReport(kind, period, state.edits, draft);
  const editedIds = useMemo(() => new Set(Object.keys(state.edits.overrides)), [state.edits.overrides]);
  const orderedIds = useMemo(() => (view ? fieldOrder(view.fields) : []), [view]);

  useEffect(() => {
    if (activeId !== null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeId, dispatch]);

  const selectField = useCallback((id: string) => {
    setDraft(undefined);
    setActiveId(id);
  }, []);

  const navigateField = useCallback(
    (dir: 1 | -1) => {
      if (!activeId || orderedIds.length === 0) return;
      const idx = orderedIds.indexOf(activeId);
      if (idx === -1) return;
      const next = orderedIds[(idx + dir + orderedIds.length) % orderedIds.length];
      if (next) selectField(next);
    },
    [activeId, orderedIds, selectField],
  );

  const handleDownload = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const blob = await typstReportService.pdf(kind, { ...(period ? { period } : {}), edits: state.edits });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `official-report-${kind}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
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
      const blob = await typstReportService.pdf(kind, { ...(period ? { period } : {}), edits: state.edits });
      await printPdf(blob);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تجهيز التقرير.');
    } finally {
      setBusy(false);
    }
  };

  if (status === 'loading' && !view) {
    return <p className="p-12 text-center text-sm text-slate-600">جارٍ تحديث الصفحات…</p>;
  }

  if (status === 'error' && !view) {
    return (
      <div className="flex flex-col items-center gap-3 p-12 text-center">
        <p className="text-sm text-destructive">تعذر تجهيز التقرير.</p>
        <button
          type="button"
          onClick={retry}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  if (!view) return null;

  const activeField = activeId ? view.fields.find((f) => f.id === activeId) ?? null : null;
  const activeValue = activeId
    ? state.edits.overrides[activeId] ?? view.defaults[activeId] ?? [{ kind: 'p', runs: [{ text: '' }] }]
    : [];
  const changes = Object.entries(state.edits.overrides).map(([id, val]) => ({
    id,
    label: plainText(val).trim() || id,
  }));

  return (
    <div className="flex flex-col gap-6 p-4 lg:flex-row lg:items-start">
      <ReportSidePanel
        sections={SECTIONS}
        hidden={state.edits.hidden}
        changes={changes}
        onToggleSection={(id) => dispatch({ type: 'toggleSection', id })}
        onJump={selectField}
        onRestoreAll={() => dispatch({ type: 'restoreAll' })}
        onDownload={() => void handleDownload()}
        onPrint={() => void handlePrint()}
        busy={busy}
      />

      <div className="min-w-0 flex-1">
        {status === 'updating' && (
          <p className="mb-2 text-center text-xs text-slate-600">جارٍ تحديث الصفحات…</p>
        )}
        {actionError && <p className="mb-2 text-center text-xs text-destructive">{actionError}</p>}
        <PageCanvas view={view} edited={editedIds} activeId={activeId} onSelect={selectField} />
      </div>

      {activeField && (
        <FieldEditor
          field={activeField}
          value={activeValue}
          anchor={anchorForField(activeField.id)}
          isOverridden={editedIds.has(activeField.id)}
          onDraft={(value) => setDraft({ id: activeField.id, value })}
          onApply={(value) => {
            dispatch({ type: 'apply', id: activeField.id, value });
            setDraft(undefined);
            setActiveId(null);
          }}
          onCancel={() => {
            setDraft(undefined);
            setActiveId(null);
          }}
          onRestore={() => {
            dispatch({ type: 'restore', id: activeField.id });
            setDraft(undefined);
            setActiveId(null);
          }}
          onNavigate={navigateField}
        />
      )}
    </div>
  );
}

function ReportRoute() {
  const { report } = useParams<{ report: string }>();
  const period = useSearchParams().get('period') ?? undefined;

  if (!isOfficialReportKind(report)) {
    return <p className="p-12 text-center text-sm">تقرير غير معروف.</p>;
  }

  return <TypstReportView kind={report} period={period} />;
}

export default function TypstReportPage() {
  return (
    <Suspense>
      <ReportRoute />
    </Suspense>
  );
}
