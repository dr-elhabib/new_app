// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const srcRoot = fileURLToPath(new URL('..', import.meta.url));

function isPrintFile(filePath: string): boolean {
  return (
    filePath.includes('/print') ||
    filePath.includes('print-demo') ||
    filePath.includes('/components/print/')
  );
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx$/.test(entry) && !/\.test\.tsx$/.test(entry)) out.push(full);
  }
  return out;
}

const sourceFiles = walk(srcRoot);
const nonPrintSourceFiles = sourceFiles.filter((f) => !isPrintFile(f));
const globalsCss = readFileSync(path.join(srcRoot, 'app/globals.css'), 'utf8');

describe('Web Interface Guidelines Audit', () => {
  it('has no literal ☰ hamburger in source files', () => {
    const offenders = sourceFiles.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return text.includes('☰');
    });
    expect(offenders).toEqual([]);
  });

  it('uses ellipsis (…) instead of (...) in user-visible loading copy', () => {
    const offenders = nonPrintSourceFiles.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return /جاري.*?\.\.\./.test(text);
    });
    expect(offenders).toEqual([]);
  });

  it('does not use transition-all in class strings', () => {
    const offenders = nonPrintSourceFiles.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return /\btransition-all\b/.test(text);
    });
    expect(offenders).toEqual([]);
  });

  it('does not use toLocaleDateString() or toLocaleString() without explicit locale', () => {
    const offenders = sourceFiles.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return /\b(toLocaleDateString|toLocaleString)\(\s*\)/.test(text);
    });
    expect(offenders).toEqual([]);
  });

  it('marks brand name أوريٌاشاد with translate="no"', () => {
    const targetFiles = [
      path.join(srcRoot, 'components/shell/ShellPrimitives.tsx'),
      path.join(srcRoot, 'components/auth/auth-shell.tsx'),
    ];
    for (const file of targetFiles) {
      const text = readFileSync(file, 'utf8');
      expect(text).toMatch(/translate="no"[^>]*>[\s\S]*?أوريٌاشاد|أوريٌاشاد[\s\S]*?translate="no"/);
    }
  });

  it('configures globals.css with color-scheme, focus-visible, and reduced-motion rules', () => {
    expect(globalsCss).toContain('color-scheme: light');
    expect(globalsCss).toMatch(/:focus-visible/);
    expect(globalsCss).toContain('prefers-reduced-motion: reduce');
  });

  it('ensures outline-none is always paired with a visible ring indicator', () => {
    const offenders = nonPrintSourceFiles.filter((file) => {
      const text = readFileSync(file, 'utf8');
      const lines = text.split('\n');
      return lines.some((line) => {
        if (/focus:outline-none|focus-visible:outline-none|outline-none/.test(line)) {
          return !/ring-2|ring-1|ring\b/.test(line);
        }
        return false;
      });
    });
    expect(offenders).toEqual([]);
  });

  it('ensures every <main in src/app carries id="main-content"', () => {
    const appFiles = nonPrintSourceFiles.filter((f) => f.includes('/src/app/'));
    const offenders = appFiles.filter((file) => {
      const text = readFileSync(file, 'utf8');
      if (/<main\b/.test(text)) {
        return !/<main[^>]*id="main-content"/.test(text);
      }
      return false;
    });
    expect(offenders).toEqual([]);
  });

  it('declares aria-live="polite" in shell and dashboard loading regions', () => {
    const shellPrimitives = readFileSync(path.join(srcRoot, 'components/shell/ShellPrimitives.tsx'), 'utf8');
    const dashboard = readFileSync(path.join(srcRoot, 'app/(app)/page.tsx'), 'utf8');

    expect(shellPrimitives).toContain('aria-live="polite"');
    expect(dashboard).toContain('aria-live="polite"');
  });
});
