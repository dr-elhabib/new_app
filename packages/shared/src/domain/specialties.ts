import { normalizeArabic } from '../text/normalize';

export const SPECIALTY_LEVELS = ['2AS', '3AS'] as const;

export interface SpecialtyRef {
  id: number;
  code: string;
  streamCode: string;
  nameAr: string;
  nameVariants: string[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesWholeWords(normalizedLabel: string, normalizedVariant: string): boolean {
  if (!normalizedVariant) return false;
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(normalizedVariant)}(?![\\p{L}\\p{N}])`,
    'u',
  );
  return pattern.test(normalizedLabel);
}

/**
 * Detect a unique specialty from a raw class/label string restricted to the given streamCode.
 * Returns the matching SpecialtyRef if exactly one specialty in that stream matches, else null.
 */
export function detectSpecialty(
  rawLabel: string,
  catalogue: SpecialtyRef[],
  streamCode: string | null,
): SpecialtyRef | null {
  if (!rawLabel || !streamCode) return null;
  const normLabel = normalizeArabic(rawLabel);
  if (!normLabel) return null;

  const matches: SpecialtyRef[] = [];
  for (const specialty of catalogue) {
    if (specialty.streamCode !== streamCode) continue;
    const matched = specialty.nameVariants.some((variant) =>
      matchesWholeWords(normLabel, normalizeArabic(variant)),
    );
    if (matched) {
      matches.push(specialty);
      if (matches.length > 1) return null;
    }
  }

  return matches.length === 1 ? matches[0]! : null;
}
