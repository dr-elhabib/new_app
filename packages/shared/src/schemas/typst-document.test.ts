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
