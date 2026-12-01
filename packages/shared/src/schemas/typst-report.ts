import { z } from 'zod';

export const FIELD_ID_PATTERN = /^[a-z0-9.-]{1,80}$/;

const MAX_OVERRIDES = 300;
const MAX_BLOCKS_PER_FIELD = 50;
const MAX_RUN_TEXT = 2000;
const MAX_TOTAL_TEXT = 20_000;
const MAX_HIDDEN_SECTIONS = 20;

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
    kind: z.enum(['p', 'li']),
    runs: z.array(richRunSchema),
  })
  .strict();
export type RichBlock = z.infer<typeof richBlockSchema>;

export const richTextSchema = z.array(richBlockSchema).max(MAX_BLOCKS_PER_FIELD);
export type RichText = z.infer<typeof richTextSchema>;

const fieldIdSchema = z.string().regex(FIELD_ID_PATTERN);

function totalTextLength(overrides: Record<string, RichText>): number {
  let total = 0;
  for (const blocks of Object.values(overrides)) {
    for (const block of blocks) {
      for (const run of block.runs) total += run.text.length;
    }
  }
  return total;
}

export const reportEditsSchema = z
  .object({
    overrides: z
      .record(fieldIdSchema, richTextSchema)
      .refine((o) => Object.keys(o).length <= MAX_OVERRIDES, {
        message: `at most ${MAX_OVERRIDES} overrides`,
      })
      .refine((o) => totalTextLength(o) <= MAX_TOTAL_TEXT, {
        message: `override text must not exceed ${MAX_TOTAL_TEXT} characters in total`,
      }),
    hidden: z.array(fieldIdSchema).max(MAX_HIDDEN_SECTIONS),
  })
  .strict();
export type ReportEdits = z.infer<typeof reportEditsSchema>;

export const renderReportRequestSchema = z
  .object({
    period: z.string().trim().min(1).max(10).optional(),
    edits: reportEditsSchema,
  })
  .strict();
export type RenderReportRequest = z.infer<typeof renderReportRequestSchema>;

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

export interface RenderedReportView {
  pages: string[];
  pageSize: { w: number; h: number };
  fields: FieldBox[];
  defaults: Record<string, RichText>;
}

/** Joins the runs of each block; blocks are separated by '\n'. */
export function plainText(value: RichText): string {
  return value.map((block) => block.runs.map((run) => run.text).join('')).join('\n');
}
