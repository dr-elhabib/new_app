import { describe, expect, it } from 'vitest';
import { documentEditsSchema, plainText, renderReportRequestSchema, type RichText } from './typst-document';

const p = (text: string): RichText => [{ kind: 'p', runs: [{ text }] }];

describe('documentEditsSchema', () => {
  it('accepts valid edits', () => {
    const edits = {
      overrides: { 'sec1.title': [{ kind: 'li' as const, runs: [{ text: 'x', bold: true }] }] },
      hidden: ['sec2'],
    };
    expect(documentEditsSchema.safeParse(edits).success).toBe(true);
  });

  it('accepts exactly 300 overrides and rejects 301', () => {
    const make = (n: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}`, p('a')]));
    expect(documentEditsSchema.safeParse({ overrides: make(300), hidden: [] }).success).toBe(true);
    expect(documentEditsSchema.safeParse({ overrides: make(301), hidden: [] }).success).toBe(false);
  });

  it('rejects 51 blocks in one field', () => {
    const blocks = (n: number): RichText =>
      Array.from({ length: n }, () => ({ kind: 'p' as const, runs: [{ text: 'a' }] }));
    expect(documentEditsSchema.safeParse({ overrides: { a: blocks(50) }, hidden: [] }).success).toBe(true);
    expect(documentEditsSchema.safeParse({ overrides: { a: blocks(51) }, hidden: [] }).success).toBe(false);
  });

  it('rejects a 2001-char run', () => {
    expect(documentEditsSchema.safeParse({ overrides: { a: p('x'.repeat(2000)) }, hidden: [] }).success).toBe(true);
    expect(documentEditsSchema.safeParse({ overrides: { a: p('x'.repeat(2001)) }, hidden: [] }).success).toBe(false);
  });

  it('rejects 20 001 total characters across overrides', () => {
    const ok = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`f${i}`, p('x'.repeat(2000))]));
    expect(documentEditsSchema.safeParse({ overrides: ok, hidden: [] }).success).toBe(true);
    const over = { ...ok, extra: p('x') };
    expect(documentEditsSchema.safeParse({ overrides: over, hidden: [] }).success).toBe(false);
  });

  it('counts custom block and added-row text toward the 20 000 total', () => {
    const fill = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`f${i}`, p('x'.repeat(2000))]));
    const block = (text: string) => ({ id: 'b1', type: 'paragraph' as const, content: p(text) });
    const row = (text: string) => ({ id: 'r1', cells: { c1: p(text) } });
    const edits = (custom: string, cell: string) => ({
      overrides: fill,
      hidden: [],
      customBlocks: { sec: [block(custom)] },
      tableEdits: { t: { addedRows: [row(cell)], deletedRowIds: [] } },
    });

    expect(documentEditsSchema.safeParse(edits('x'.repeat(1000), 'x'.repeat(1000))).success).toBe(true);
    expect(documentEditsSchema.safeParse(edits('x'.repeat(1001), 'x'.repeat(1000))).success).toBe(false);
    expect(documentEditsSchema.safeParse(edits('x'.repeat(1000), 'x'.repeat(1001))).success).toBe(false);
  });

  it('accepts 200 runs in a block and rejects 201', () => {
    const runs = (n: number): RichText => [{ kind: 'p', runs: Array.from({ length: n }, () => ({ text: 'a' })) }];
    expect(documentEditsSchema.safeParse({ overrides: { a: runs(200) }, hidden: [] }).success).toBe(true);
    expect(documentEditsSchema.safeParse({ overrides: { a: runs(201) }, hidden: [] }).success).toBe(false);
  });

  it('accepts 30 cells in an added row and rejects 31', () => {
    const row = (n: number) => ({
      id: 'r1',
      cells: Object.fromEntries(Array.from({ length: n }, (_, i) => [`c${i}`, p('a')])),
    });
    const edits = (n: number) => ({
      overrides: {},
      hidden: [],
      tableEdits: { t: { addedRows: [row(n)], deletedRowIds: [] } },
    });
    expect(documentEditsSchema.safeParse(edits(30)).success).toBe(true);
    expect(documentEditsSchema.safeParse(edits(31)).success).toBe(false);
  });

  it('accepts edits to 20 tables and custom blocks in 20 sections, and rejects 21', () => {
    const tables = (n: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`t${i}`, { addedRows: [], deletedRowIds: [] }]));
    const sections = (n: number) =>
      Object.fromEntries(
        Array.from({ length: n }, (_, i) => [`s${i}`, [{ id: 'b', type: 'paragraph' as const, content: p('a') }]]),
      );
    const base = { overrides: {}, hidden: [] };
    expect(documentEditsSchema.safeParse({ ...base, tableEdits: tables(20) }).success).toBe(true);
    expect(documentEditsSchema.safeParse({ ...base, tableEdits: tables(21) }).success).toBe(false);
    expect(documentEditsSchema.safeParse({ ...base, customBlocks: sections(20) }).success).toBe(true);
    expect(documentEditsSchema.safeParse({ ...base, customBlocks: sections(21) }).success).toBe(false);
  });

  it('accepts styles and page breaks for 300 fields and rejects 301', () => {
    const keyed = <T,>(n: number, value: T) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}`, value]));
    const base = { overrides: {}, hidden: [] };
    expect(documentEditsSchema.safeParse({ ...base, fieldStyles: keyed(300, { align: 'center' }) }).success).toBe(true);
    expect(documentEditsSchema.safeParse({ ...base, fieldStyles: keyed(301, { align: 'center' }) }).success).toBe(false);
    expect(documentEditsSchema.safeParse({ ...base, pageBreaksBefore: keyed(300, true) }).success).toBe(true);
    expect(documentEditsSchema.safeParse({ ...base, pageBreaksBefore: keyed(301, true) }).success).toBe(false);
  });

  it('rejects 21 hidden sections', () => {
    const hidden = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);
    expect(documentEditsSchema.safeParse({ overrides: {}, hidden: hidden(20) }).success).toBe(true);
    expect(documentEditsSchema.safeParse({ overrides: {}, hidden: hidden(21) }).success).toBe(false);
  });

  it('rejects a bad field id and unknown keys', () => {
    expect(documentEditsSchema.safeParse({ overrides: { 'A B': p('a') }, hidden: [] }).success).toBe(false);
    expect(documentEditsSchema.safeParse({ overrides: {}, hidden: ['A B'] }).success).toBe(false);
    expect(documentEditsSchema.safeParse({ overrides: {}, hidden: [], extra: 1 }).success).toBe(false);
    expect(
      documentEditsSchema.safeParse({
        overrides: { a: [{ kind: 'p', runs: [{ text: 'a', color: 'red' }] }] },
        hidden: [],
      }).success,
    ).toBe(false);
  });
});

describe('renderReportRequestSchema', () => {
  it('trims the period and makes it optional', () => {
    const edits = { overrides: {}, hidden: [] };
    expect(renderReportRequestSchema.parse({ period: ' 2026-01 ', edits }).period).toBe('2026-01');
    expect(renderReportRequestSchema.safeParse({ edits }).success).toBe(true);
    expect(renderReportRequestSchema.safeParse({ period: '  ', edits }).success).toBe(false);
    expect(renderReportRequestSchema.safeParse({ period: '12345678901', edits }).success).toBe(false);
  });
});

describe('plainText', () => {
  it('joins runs and separates blocks with a newline', () => {
    const value: RichText = [
      { kind: 'p', runs: [{ text: 'a' }, { text: 'b', bold: true }] },
      { kind: 'li', runs: [{ text: 'c' }] },
    ];
    expect(plainText(value)).toBe('ab\nc');
    expect(plainText([])).toBe('');
  });
});
