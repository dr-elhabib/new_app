import type { DocumentEdits, RenderedDocumentView } from '@oriachad/shared';

export interface DocumentSectionDef {
  id: string;
  label: string;
  anchorFieldId?: string;
}

export interface DocumentTableDef {
  id: string;
  label: string;
  cols: number;
}

export interface DocumentStudioProps {
  title: string;
  subtitle?: string;
  backHref: string;
  backLabel?: string;
  documentKey: string;
  /** The signed-in user, whose draft of this document is kept; null until known (not kept). */
  userId: number | null;
  sections: readonly DocumentSectionDef[];
  editableTables?: readonly DocumentTableDef[];
  narrativeSections?: readonly string[];
  pdfFilename?: string;
  renderView(edits: DocumentEdits, signal?: AbortSignal): Promise<RenderedDocumentView>;
  exportPdf(edits: DocumentEdits): Promise<Blob>;
}
