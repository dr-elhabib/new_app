import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../../tailwind.config';

const srcRoot = path.join(process.cwd(), 'src');

interface ThemeExtend {
  fontFamily: { sans: string[]; display: string[]; arabic: string[] };
  fontSize: Record<'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl', [string]>;
}

const theme = (config as unknown as { theme: { extend: ThemeExtend } }).theme.extend;

describe('typography', () => {
  it('maps body to IBM Plex Sans Arabic and display to Cairo', () => {
    expect(theme.fontFamily.sans[0]).toBe('var(--font-plex-arabic)');
    expect(theme.fontFamily.display[0]).toBe('var(--font-cairo)');
  });

  it('keeps the print face (font-arabic) on Cairo', () => {
    expect(theme.fontFamily.arabic[0]).toBe('var(--font-cairo)');
    expect(theme.fontFamily.arabic).toContain('Cairo');
  });

  it('uses the spec type scale', () => {
    expect(theme.fontSize.sm[0]).toBe('13px');
    expect(theme.fontSize.lg[0]).toBe('15px');
    expect(theme.fontSize.xl[0]).toBe('20px');
    expect(theme.fontSize['2xl'][0]).toBe('28px');
  });

  it('loads both self-hosted fonts with next/font/local variables in the root layout', () => {
    const layout = readFileSync(path.join(srcRoot, 'app/layout.tsx'), 'utf8');
    expect(layout).toContain('next/font/local');
    expect(layout).toContain('ibm-plex-sans-arabic');
    expect(layout).toContain('cairo-');
    expect(layout).toContain('--font-plex-arabic');
    expect(layout).toContain('--font-cairo');
  });
});
