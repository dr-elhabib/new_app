// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const srcRoot = fileURLToPath(new URL('..', import.meta.url));

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx$/.test(entry) && !/\.test\.tsx$/.test(entry)) out.push(full);
  }
  return out;
}

describe('no native browser dialogs', () => {
  it('uses PromptDialog and toasts instead of alert()/prompt()', () => {
    const offenders = walk(srcRoot).filter((file) => {
      const text = readFileSync(file, 'utf8');
      return /\balert\(/.test(text) || /\bprompt\(/.test(text);
    });
    expect(offenders).toEqual([]);
  });
});
