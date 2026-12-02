import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect } from 'vitest';
import type { TypstRenderer } from '../../src/typst/typst-renderer';

const run = promisify(execFile);

/** Git-ignored scratch space for rendered test PDFs. */
const ARTIFACTS_DIR = path.resolve(__dirname, '../../test-artifacts');

/** Bidi embedding/override/mark characters that `pdftotext` wraps around RTL runs. */
const BIDI_CONTROLS = /[‎‏‪-‮⁦-⁩]/g;

interface Units {
  units: string[];
  /** The unit begins a word. */
  starts: boolean[];
  /** The unit ends a word. */
  ends: boolean[];
}

/**
 * Splits text into words — a digit run, a single punctuation mark or symbol, or a run of other
 * non-space characters — and words into units: a digit run is one unit, any other character one
 * unit each.
 */
function split(text: string): Units {
  const out: Units = { units: [], starts: [], ends: [] };
  const words = text
    .replace(BIDI_CONTROLS, '')
    .split(/\s+/)
    .flatMap((token) => token.match(/\d+|[\p{P}\p{S}]|[^\d\p{P}\p{S}]+/gu) ?? []);
  for (const word of words) {
    const parts = /^\d+$/.test(word) ? [word] : [...word];
    parts.forEach((u, i) => {
      out.units.push(u);
      out.starts.push(i === 0);
      out.ends.push(i === parts.length - 1);
    });
  }
  return out;
}

const units = (text: string): string[] => split(text).units;

/**
 * The text of a rendered PDF, searched in a way that survives `pdftotext`'s Arabic extraction.
 *
 * `pdftotext` cannot round-trip Arabic from a Typst PDF exactly: a glyph that stands for several
 * letters (lam-alef, Cairo's «تر», «سي», «لى» ligatures …) comes out with its letters reversed,
 * the parts of an LTR run inside RTL text come out reversed («2026-10-04» as «04-10-2026»), and
 * the spaces around such runs move. The letters themselves all come out, next to each other. So
 * a phrase is found when a stretch of whole words of the extracted text holds exactly the
 * phrase's units — a unit being a digit run (a number keeps its digits in order: «143» is not
 * «134») or any other single character — in any order, ignoring whitespace. A phrase that was not
 * printed, or was printed with any letter or number changed, is not found; nor is a word found
 * inside a longer one («الشعبة» is not in «الشعبية»).
 */
export class PrintedText {
  private readonly units: string[];
  private readonly starts: boolean[];
  private readonly ends: boolean[];

  constructor(readonly raw: string) {
    ({ units: this.units, starts: this.starts, ends: this.ends } = split(raw));
  }

  /** Unit index where `phrase` starts at or after `from`, or -1. */
  indexOf(phrase: string, from = 0): number {
    const target = units(phrase);
    const need = new Map<string, number>();
    for (const u of target) need.set(u, (need.get(u) ?? 0) + 1);
    const have = new Map<string, number>();
    let matched = 0;
    const add = (u: string, delta: 1 | -1) => {
      const wanted = need.get(u);
      if (wanted === undefined) return;
      const before = have.get(u) ?? 0;
      const after = before + delta;
      have.set(u, after);
      if (before === wanted) matched -= 1;
      if (after === wanted) matched += 1;
    };
    const k = target.length;
    for (let i = from; i < this.units.length; i += 1) {
      add(this.units[i]!, 1);
      if (i - from >= k) add(this.units[i - k]!, -1);
      const start = i - k + 1;
      if (start >= from && matched === need.size && this.starts[start] && this.ends[i]) return start;
    }
    return -1;
  }

  has(phrase: string): boolean {
    return this.indexOf(phrase) !== -1;
  }

  /** How many times `phrase` is printed (non-overlapping). */
  count(phrase: string): number {
    const size = units(phrase).length;
    let n = 0;
    for (let at = this.indexOf(phrase); at !== -1; at = this.indexOf(phrase, at + size)) n += 1;
    return n;
  }

  /** The numbers printed between the first `from` and the next `to` (both excluded), sorted. */
  numbersBetween(from: string, to: string): number[] {
    const start = this.indexOf(from);
    expect(start, `«${from}» is printed`).toBeGreaterThanOrEqual(0);
    const after = start + units(from).length;
    const end = this.indexOf(to, after);
    expect(end, `«${to}» is printed after «${from}»`).toBeGreaterThanOrEqual(0);
    return this.units
      .slice(after, end)
      .filter((u) => /^\d+$/.test(u))
      .map(Number)
      .sort((a, b) => a - b);
  }
}

export function expectPrinted(text: PrintedText, phrase: string): void {
  expect(text.has(phrase), `«${phrase}» should be printed in:\n${text.raw}`).toBe(true);
}

export function expectNotPrinted(text: PrintedText, phrase: string): void {
  expect(text.has(phrase), `«${phrase}» should not be printed in:\n${text.raw}`).toBe(false);
}

/** Compiles a template to PDF with the real Typst compiler and extracts its text. */
export async function renderPdfText(
  renderer: TypstRenderer,
  template: string,
  data: unknown,
): Promise<PrintedText> {
  const out = await renderer.compile({ key: `pdf-text-${template}`, template, data, pdf: true });
  if (!out.pdf) throw new Error(`${template}: the compiler returned no PDF`);
  mkdirSync(ARTIFACTS_DIR, { recursive: true });
  const dir = mkdtempSync(path.join(ARTIFACTS_DIR, 'pdf-text-'));
  try {
    const file = path.join(dir, 'doc.pdf');
    writeFileSync(file, out.pdf);
    const { stdout } = await run('pdftotext', ['-enc', 'UTF-8', file, '-']);
    return new PrintedText(stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
