import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Read the API package version from apps/api/package.json; falls back to '0.0.0'. */
export function loadAppVersion(): string {
  try {
    const pkg = JSON.parse(
      readFileSync(resolve(__dirname, '../../package.json'), 'utf8'),
    ) as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}
