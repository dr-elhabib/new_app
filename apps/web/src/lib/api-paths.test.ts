// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('..', import.meta.url));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') || path.endsWith('.tsx') ? [path] : [];
  });
}

/**
 * apiFetch already prefixes `/api` (and next.config rewrites `/api/:path*` to
 * the API). A call site that also passes `/api/...` requests `/api/api/...`,
 * which the API answers with 404.
 */
describe('apiFetch paths', () => {
  it('call sites never repeat the /api prefix', () => {
    const offenders = sourceFiles(SRC)
      .filter((path) => !path.endsWith('.test.ts') && !path.endsWith('lib/api.ts'))
      .flatMap((path) => {
        const text = readFileSync(path, 'utf8');
        return /apiFetch[^;\n]*?\(\s*['"`]\/api\//.test(text) ? [path.slice(SRC.length)] : [];
      });
    expect(offenders).toEqual([]);
  });
});
