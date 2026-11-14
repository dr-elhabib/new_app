import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../../tailwind.config';

const srcRoot = path.join(process.cwd(), 'src');
const colors = (config as { theme: { extend: { colors: Record<string, unknown> } } }).theme.extend
  .colors;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx$/.test(entry)) out.push(full);
  }
  return out;
}

describe('design tokens', () => {
  it('declares every semantic token the app references in Tailwind', () => {
    const tokenPattern =
      /\b(?:bg|text|border|ring|divide|placeholder|accent|caret|outline|fill|stroke)-(background|foreground|card|card-foreground|muted|muted-foreground|primary|primary-foreground|secondary|secondary-foreground|accent|accent-foreground|destructive|destructive-foreground|success|warning|border|input|ring)\b/g;

    const missing = new Set<string>();
    for (const file of walk(srcRoot)) {
      for (const match of readFileSync(file, 'utf8').matchAll(tokenPattern)) {
        const token = match[1]!;
        const [base, shade] = token.split('-');
        const value = (colors as Record<string, unknown>)[base!];
        const defined =
          typeof value === 'string'
            ? shade === undefined
            : value !== null &&
              typeof value === 'object' &&
              (value as Record<string, unknown>)[shade ?? 'DEFAULT'] !== undefined;
        if (!defined) missing.add(token);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('defines the palette from the spec and maps it to CSS variables', () => {
    const palette = colors as Record<string, string | { DEFAULT: string; light?: string }>;
    const ocean = palette.ocean as { DEFAULT: string; light: string };
    expect(ocean.DEFAULT).toContain('--ocean');
    expect(ocean.light).toContain('--ocean-light');
    expect(String(palette.sky)).toContain('--sky');
    expect(String(palette.sand)).toContain('--sand');
    expect(String(palette.ink)).toContain('--ink');
    expect(String(palette.clay)).toContain('--clay');
  });

  it('sets color-scheme, a base focus-visible ring, and reduced-motion in globals.css', () => {
    const css = readFileSync(path.join(srcRoot, 'app/globals.css'), 'utf8');
    expect(css).toContain('color-scheme: light');
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });

  it('defines Odoo 17 enterprise tokens and chevron stage classes in globals.css', () => {
    const css = readFileSync(path.join(srcRoot, 'app/globals.css'), 'utf8');
    expect(css).toContain('--chevron-active');
    expect(css).toContain('--chevron-done');
    expect(css).toContain('--chevron-todo');
    expect(css).toContain('.odoo-statusbar');
    expect(css).toContain('.odoo-stage');
  });
});
