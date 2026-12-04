import { normalizeArabic } from '../text/normalize';
import { formatClassCodeAr, parseClassCode } from './classes';

export const SPECIALTY_LEVELS = ['2AS', '3AS'] as const;

/** The only streams whose classes carry a specialty (تخصص). */
export const SPECIALTY_STREAMS = ['TM', 'LE'] as const;

/** True for a class that should carry a specialty: level 2AS/3AS in stream TM or LE. */
export function classNeedsSpecialty(code: string): boolean {
  const parsed = parseClassCode(code);
  if (!parsed?.stream) return false;
  return (
    (SPECIALTY_LEVELS as readonly string[]).includes(parsed.level) &&
    (SPECIALTY_STREAMS as readonly string[]).includes(parsed.stream)
  );
}

/** A class name for pickers, with its specialty after it: «ثانية ثانوي الهندسة 1 · هندسة كهربائية». */
export function formatClassLabelAr(code: string, specialtyNameAr: string | null): string {
  const name = formatClassCodeAr(code);
  return specialtyNameAr ? `${name} · ${specialtyNameAr}` : name;
}

/** The notice shown when a class's detected specialty is not offered by the establishment. */
export function unofferedSpecialtyMessage(specialtyNameAr: string, classCode: string): string {
  return `التخصص «${specialtyNameAr}» (القسم ${classCode}) غير موجود في التخصصات المتوفرة في المؤسسة، يجب إضافته`;
}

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
