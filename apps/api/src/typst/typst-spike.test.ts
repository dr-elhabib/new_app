import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { NodeCompiler, type NodeTypstDocument } from '@myriaddreamin/typst-ts-node-compiler';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

/**
 * Spike gate for the Typst report pilot (spec "Risks to verify early" 1–4): the native
 * compiler loads, Arabic text and an RTL table lay out with Cairo, every field reports a
 * usable box (also inside table cells), user text containing Typst syntax is inert, and
 * warm compiles stay inside the live-preview budget. Real compiler, no mocks.
 */

const API_DIR = path.resolve(__dirname, '../..');
/** `spike.typ` is a test fixture; it imports the production `oria.typ` through a symlink. */
const TEMPLATES_DIR = path.join(API_DIR, 'test/fixtures/typst');
const FONTS_DIR = path.join(API_DIR, 'assets/fonts');
const ARTIFACTS_DIR = path.join(API_DIR, 'test-artifacts');

const A4 = { w: 595.28, h: 841.89 };
const FONT_SIZE_PT = 11; // spike.typ body text size
const WARM_BUDGET_MS = 150;

type RichRun = { text: string; bold?: boolean; italic?: boolean; underline?: boolean };
type RichText = { kind: 'p' | 'li'; runs: RichRun[] }[];

const fieldBoxSchema = z.object({
  id: z.string(),
  page: z.number(),
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
  rich: z.enum(['inline', 'block']),
});
type SpikeFieldBox = z.infer<typeof fieldBoxSchema>;

const TYPST_SYNTAX = '#import "x": * ] $ \\ <l>';

const plain = (text: string): RichText => [{ kind: 'p', runs: [{ text }] }];

function spikeData(variant: number) {
  const cell = (row: number, col: number): RichText =>
    plain(row === 1 ? `العمود ${col}` : `${(row - 1) * 3 + col + variant * 10}`);
  return {
    paragraph:
      'بلغ عدد التلاميذ المتابعين 245 تلميذا في 12 قسما خلال الفصل الأول من السنة الدراسية 2026/2027.',
    table: [1, 2, 3].map((row) => [1, 2, 3].map((col) => cell(row, col))),
    list: [
      { kind: 'li', runs: [{ text: 'مقابلات فردية: ', bold: true }, { text: '18 مقابلة' }] },
      { kind: 'li', runs: [{ text: 'حصص إعلامية جماعية', underline: true }] },
    ] satisfies RichText,
    syntax: plain(TYPST_SYNTAX),
  };
}

describe('Typst spike', () => {
  let compiler: NodeCompiler;

  function compileSpike(variant: number): NodeTypstDocument {
    const result = compiler.compile({
      // Resolved against the process cwd, not the workspace: pass it absolute.
      mainFilePath: path.join(TEMPLATES_DIR, 'spike.typ'),
      inputs: { data: JSON.stringify(spikeData(variant)) },
    });
    const error = result.takeError();
    expect(error?.shortDiagnostics ?? []).toEqual([]);
    const doc = result.result;
    if (!doc) throw new Error('Typst produced no document');
    return doc;
  }

  function fieldBoxes(doc: NodeTypstDocument): SpikeFieldBox[] {
    const values: unknown = compiler.query(doc, { selector: '<oria-field>', field: 'value' });
    return z.array(fieldBoxSchema).parse(values);
  }

  beforeAll(() => {
    compiler = NodeCompiler.create({ workspace: TEMPLATES_DIR, fontArgs: [{ fontPaths: [FONTS_DIR] }] });
  });

  it('compiles the spike to one A4 page and writes the PDF artifact', () => {
    const doc = compileSpike(0);

    expect(doc.numOfPages).toBe(1);
    expect(compiler.svg(doc)).toContain('<svg');

    mkdirSync(ARTIFACTS_DIR, { recursive: true });
    writeFileSync(path.join(ARTIFACTS_DIR, 'typst-spike.pdf'), compiler.pdf(doc));
  });

  it('records a box for every field, inside the page', () => {
    const boxes = fieldBoxes(compileSpike(0));

    const tableIds = [1, 2, 3].flatMap((r) => [1, 2, 3].map((c) => `t.r${r}.c${c}`));
    expect(boxes.map((b) => b.id).sort()).toEqual([...tableIds, 'spike.list', 'spike.syntax'].sort());
    for (const box of boxes) {
      expect(box.page).toBe(1);
      expect(box.w).toBeGreaterThan(0);
      expect(box.h).toBeGreaterThan(0);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(A4.w);
      expect(box.y + box.h).toBeLessThanOrEqual(A4.h);
    }
    expect(boxes.find((b) => b.id === 'spike.list')?.rich).toBe('block');
    expect(boxes.find((b) => b.id === 't.r1.c1')?.rich).toBe('inline');
  });

  it('sizes boxes to the printed ink, not the cap-height-to-baseline text frame', () => {
    const boxes = fieldBoxes(compileSpike(0));
    const height = (id: string) => boxes.find((b) => b.id === id)?.h ?? 0;

    // Two list lines, each with ascending and descending Arabic letters.
    expect(height('spike.list')).toBeGreaterThanOrEqual(2 * FONT_SIZE_PT);
    // One line: room for Cairo's ascenders and descenders, not just the 7.7pt text frame.
    for (const id of ['t.r1.c1', 't.r2.c1', 'spike.syntax']) {
      expect(height(id)).toBeGreaterThanOrEqual(1.2 * FONT_SIZE_PT);
    }
  });

  it('lays table cells out right-to-left within a row', () => {
    const boxes = fieldBoxes(compileSpike(0));
    const at = (id: string) => {
      const box = boxes.find((b) => b.id === id);
      if (!box) throw new Error(`missing field ${id}`);
      return box;
    };

    for (const row of [1, 2, 3]) {
      const c1 = at(`t.r${row}.c1`);
      const c2 = at(`t.r${row}.c2`);
      const c3 = at(`t.r${row}.c3`);
      expect(c1.x).toBeGreaterThan(c2.x + c2.w);
      expect(c2.x).toBeGreaterThan(c3.x + c3.w);
      expect(c1.y).toBeCloseTo(c2.y, 0);
      expect(c2.y).toBeCloseTo(c3.y, 0);
    }
    expect(at('t.r2.c1').y).toBeGreaterThan(at('t.r1.c1').y + at('t.r1.c1').h);
  });

  it('treats Typst syntax in a value as plain text', () => {
    const boxes = fieldBoxes(compileSpike(0));

    expect(boxes.find((b) => b.id === 'spike.syntax')?.w).toBeGreaterThan(0);
  });

  it('compiles warm within the live-preview budget', () => {
    compileSpike(0);
    const compileMs: number[] = [];
    const fullMs: number[] = [];
    for (let variant = 1; variant <= 5; variant++) {
      const start = performance.now();
      const doc = compileSpike(variant);
      compileMs.push(performance.now() - start);
      compiler.svg(doc);
      fieldBoxes(doc);
      fullMs.push(performance.now() - start);
    }

    const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
    const fmt = (xs: number[]) => xs.map((ms) => ms.toFixed(1)).join(', ');
    console.info(
      `[typst-spike] warm compile ms: ${fmt(compileMs)} (median ${median(compileMs).toFixed(1)}); ` +
        `compile+svg+query ms: ${fmt(fullMs)} (median ${median(fullMs).toFixed(1)})`,
    );
    expect(median(compileMs)).toBeLessThan(WARM_BUDGET_MS);
  });
});
