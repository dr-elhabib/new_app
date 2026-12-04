import type { PreOrientationInput } from './types';

/** JSON with object keys sorted, so two equal values give one string whatever their key order (jsonb reorders keys). */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/**
 * Whether two frozen pre-orientation inputs describe the same data. Overrides are left out:
 * they live in their own table and never make a draft stale.
 */
export function samePreOrientationInputs(a: PreOrientationInput, b: PreOrientationInput): boolean {
  return canonicalJson({ ...a, overrides: [] }) === canonicalJson({ ...b, overrides: [] });
}
