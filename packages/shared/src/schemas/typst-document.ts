import { z } from 'zod';

export const FIELD_ID_PATTERN = /^[a-z0-9.-]{1,80}$/;
export const TEMPLATE_NAME_PATTERN = /^[a-z0-9-]{1,40}$/;

const MAX_OVERRIDES = 300;
const MAX_BLOCKS_PER_FIELD = 50;
const MAX_RUNS_PER_BLOCK = 200;
const MAX_RUN_TEXT = 2000;
/** Every edited text together: overrides, custom blocks and added table cells. */
const MAX_TOTAL_TEXT = 20_000;
const MAX_HIDDEN_SECTIONS = 20;
const MAX_EDITED_TABLES = 20;
const MAX_ADDED_ROWS_PER_TABLE = 30;
const MAX_CELLS_PER_ROW = 30;
const MAX_CUSTOM_BLOCK_SECTIONS = 20;
const MAX_CUSTOM_BLOCKS_PER_SECTION = 20;

export const richRunSchema = z
  .object({
    text: z.string().max(MAX_RUN_TEXT),
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
  })
  .strict();
export type RichRun = z.infer<typeof richRunSchema>;

export const richBlockSchema = z
  .object({
    kind: z.enum(['p', 'li', 'ol']),
    runs: z.array(richRunSchema).max(MAX_RUNS_PER_BLOCK),
  })
  .strict();
export type RichBlock = z.infer<typeof richBlockSchema>;

export const richTextSchema = z.array(richBlockSchema).max(MAX_BLOCKS_PER_FIELD);
export type RichText = z.infer<typeof richTextSchema>;

const fieldIdSchema = z.string().regex(FIELD_ID_PATTERN);

/** A record keyed by field id, with at most `max` keys. */
function boundedRecord<T extends z.ZodTypeAny>(value: T, max: number, what: string) {
  return z.record(fieldIdSchema, value).refine((r) => Object.keys(r).length <= max, {
    message: `at most ${max} ${what}`,
  });
}

export const fieldStyleSchema = z
  .object({
    align: z.enum(['right', 'center', 'left']).optional(),
    fontSizeDelta: z.union([z.literal(-1), z.literal(0), z.literal(1)]).optional(),
  })
  .strict();
export type FieldStyle = z.infer<typeof fieldStyleSchema>;

export const tableAddedRowSchema = z
  .object({
    id: z.string().min(1).max(60),
    cells: boundedRecord(richTextSchema, MAX_CELLS_PER_ROW, 'cells per row'),
    afterRowId: z.string().min(1).max(60).optional(),
  })
  .strict();
export type TableAddedRow = z.infer<typeof tableAddedRowSchema>;

export const tableEditSchema = z
  .object({
    addedRows: z.array(tableAddedRowSchema).max(MAX_ADDED_ROWS_PER_TABLE),
    deletedRowIds: z.array(z.string().min(1).max(60)).max(MAX_ADDED_ROWS_PER_TABLE),
  })
  .strict();
export type TableEdit = z.infer<typeof tableEditSchema>;

export const customBlockSchema = z
  .object({
    id: z.string().min(1).max(60),
    type: z.enum(['paragraph', 'bullets', 'numbered', 'callout']),
    content: richTextSchema,
  })
  .strict();
export type CustomDocumentBlock = z.infer<typeof customBlockSchema>;

export const documentLayoutSchema = z
  .object({
    fontSizePt: z.union([z.literal(10), z.literal(11), z.literal(12)]),
    margins: z.enum(['narrow', 'normal', 'wide']),
    lineLeading: z.enum(['compact', 'normal', 'relaxed']),
    showLogo: z.boolean(),
    showPageNumbers: z.boolean(),
  })
  .strict();
export type DocumentLayoutSettings = z.infer<typeof documentLayoutSchema>;

export const DEFAULT_DOCUMENT_LAYOUT: DocumentLayoutSettings = {
  fontSizePt: 11,
  margins: 'normal',
  lineLeading: 'normal',
  showLogo: true,
  showPageNumbers: true,
};

function richTextLength(value: RichText): number {
  let total = 0;
  for (const block of value) {
    for (const run of block.runs) total += run.text.length;
  }
  return total;
}

/** The length of every text an edit carries: overrides, custom blocks and added table cells. */
function totalTextLength(edits: {
  overrides: Record<string, RichText>;
  customBlocks?: Record<string, CustomDocumentBlock[]>;
  tableEdits?: Record<string, TableEdit>;
}): number {
  let total = 0;
  for (const value of Object.values(edits.overrides)) total += richTextLength(value);
  for (const blocks of Object.values(edits.customBlocks ?? {})) {
    for (const block of blocks) total += richTextLength(block.content);
  }
  for (const table of Object.values(edits.tableEdits ?? {})) {
    for (const row of table.addedRows) {
      for (const cell of Object.values(row.cells)) total += richTextLength(cell);
    }
  }
  return total;
}

export const documentEditsSchema = z
  .object({
    overrides: boundedRecord(richTextSchema, MAX_OVERRIDES, 'overrides'),
    hidden: z.array(fieldIdSchema).max(MAX_HIDDEN_SECTIONS),
    fieldStyles: boundedRecord(fieldStyleSchema, MAX_OVERRIDES, 'field styles').optional(),
    tableEdits: boundedRecord(tableEditSchema, MAX_EDITED_TABLES, 'edited tables').optional(),
    customBlocks: boundedRecord(
      z.array(customBlockSchema).max(MAX_CUSTOM_BLOCKS_PER_SECTION),
      MAX_CUSTOM_BLOCK_SECTIONS,
      'sections with custom blocks',
    ).optional(),
    pageBreaksBefore: boundedRecord(z.boolean(), MAX_OVERRIDES, 'page breaks').optional(),
    layout: documentLayoutSchema.optional(),
  })
  .strict()
  .refine((edits) => totalTextLength(edits) <= MAX_TOTAL_TEXT, {
    message: `edited text must not exceed ${MAX_TOTAL_TEXT} characters in total`,
  });
export type DocumentEdits = z.infer<typeof documentEditsSchema>;

export const renderReportRequestSchema = z
  .object({
    period: z.string().trim().min(1).max(10).optional(),
    edits: documentEditsSchema,
  })
  .strict();
export type RenderReportRequest = z.infer<typeof renderReportRequestSchema>;

export const genericTypstRenderSchema = z
  .object({
    template: z.string().regex(TEMPLATE_NAME_PATTERN),
    data: z.unknown(),
    edits: documentEditsSchema,
  })
  .strict();
export type GenericTypstRenderRequest = z.infer<typeof genericTypstRenderSchema>;

export type FieldCapability = 'inline' | 'block';

export interface FieldBox {
  id: string;
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rich: FieldCapability;
}

export interface DocumentSectionMeta {
  id: string;
  label: string;
  anchorFieldId?: string;
}

export interface DocumentTableMeta {
  id: string;
  label: string;
  cols: number;
}

export interface RenderedDocumentView {
  pages: string[];
  pageSize: { w: number; h: number };
  fields: FieldBox[];
  defaults: Record<string, RichText>;
  sections?: DocumentSectionMeta[];
  tables?: DocumentTableMeta[];
}

/** Joins the runs of each block; blocks are separated by '\n'. */
export function plainText(value: RichText): string {
  return value.map((block) => block.runs.map((run) => run.text).join('')).join('\n');
}
