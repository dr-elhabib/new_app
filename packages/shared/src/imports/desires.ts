import { z } from 'zod';
import { normalizeArabic } from '../text/normalize';
import { parseExcelDate } from '../text/parse';
import type { HeaderMatch, ImportColumn, ImportDefinition } from './types';

export const desireFixedColumns: ImportColumn[] = [
  {
    key: 'fullName',
    headers: [
      'اللقب والاسم',
      'الاسم واللقب',
      'اسم ولقب التلميذ',
      'اسم التلميذ',
      'التلميذ',
      'nom et prenom',
      'nom',
    ],
    required: true,
  },
  {
    key: 'birthDate',
    headers: ['تاريخ الميلاد', 'تاريخ الازدياد', 'الميلاد', 'date de naissance'],
    required: false,
  },
];

export const desireImportOptionsSchema = z.object({
  classId: z.coerce.number().int().positive(),
});
export type DesireImportOptions = z.infer<typeof desireImportOptionsSchema>;

export interface DesireImportWish {
  rank: number;
  rawOption: string;
}

export const desireRowSchema = z.object({
  fullName: z.string().trim().min(1, 'MISSING_NAME'),
  birthDate: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === null || String(v).trim() === '') return undefined;
      return parseExcelDate(v) ?? undefined;
    }),
  wishes: z
    .array(
      z.object({
        rank: z.number().int().min(1).max(10),
        rawOption: z.string().trim().min(1),
      }),
    )
    .default([]),
});

export type DesireImportRow = z.infer<typeof desireRowSchema>;

const WISH_HEADER_PATTERNS = [
  /^(?:ال)?رغبه\s*(\d+)$/i,
  /^ر\s*(\d+)$/i,
  /^(?:ال)?اختيار\s*(\d+)$/i,
  /^(?:wish|rank|r)\s*(\d+)$/i,
];

/** Extracts wish rank (1..10) from a spreadsheet column header, or null if not a wish column. */
export function parseWishRankHeader(header: string): number | null {
  const norm = normalizeArabic(header.trim());
  if (!norm) return null;
  for (const pattern of WISH_HEADER_PATTERNS) {
    const m = pattern.exec(norm);
    if (m) {
      const rank = Number(m[1]);
      if (Number.isInteger(rank) && rank >= 1 && rank <= 10) {
        return rank;
      }
    }
  }
  return null;
}

/** Extracts dynamic wish columns (`الرغبة 1`, `الرغبة 2`, ...) from a spreadsheet row. */
export function extractDesireRowDynamic(
  row: string[],
  match: HeaderMatch,
  headerRow: string[],
): Record<string, unknown> {
  const mappedIndices = new Set(Object.values(match.columnIndex));
  const wishes: DesireImportWish[] = [];

  for (let c = 0; c < headerRow.length; c++) {
    if (mappedIndices.has(c)) continue;
    const header = headerRow[c];
    if (!header) continue;
    const rank = parseWishRankHeader(header);
    if (rank === null) continue;
    const raw = (row[c] ?? '').trim();
    if (!raw) continue;
    wishes.push({ rank, rawOption: raw });
  }

  wishes.sort((a, b) => a.rank - b.rank);
  return { wishes };
}

export const desireImportDef: ImportDefinition<DesireImportRow> = {
  kind: 'DESIRES',
  columns: desireFixedColumns,
  rowSchema: desireRowSchema,
  extractDynamic: extractDesireRowDynamic,
};

export type DesireValidationErrorCode =
  | 'DUPLICATE_OPTION'
  | 'DUPLICATE_RANK'
  | 'NON_CONTIGUOUS_RANKS'
  | 'DISALLOWED_OPTION';

/**
 * Validates a student's wish list:
 * - No duplicate options
 * - No duplicate ranks
 * - Ranks are contiguous from 1..k when non-empty
 * - Every optionId is in `allowedOptionIds`
 */
export function validateDesireWishes(
  wishes: Array<{ rank: number; optionId: number }>,
  allowedOptionIds: Set<number>,
): DesireValidationErrorCode | null {
  if (wishes.length === 0) return null;

  const seenRanks = new Set<number>();
  const seenOptions = new Set<number>();

  for (const w of wishes) {
    if (!allowedOptionIds.has(w.optionId)) return 'DISALLOWED_OPTION';
    if (seenRanks.has(w.rank)) return 'DUPLICATE_RANK';
    if (seenOptions.has(w.optionId)) return 'DUPLICATE_OPTION';
    seenRanks.add(w.rank);
    seenOptions.add(w.optionId);
  }

  for (let expected = 1; expected <= wishes.length; expected++) {
    if (!seenRanks.has(expected)) return 'NON_CONTIGUOUS_RANKS';
  }

  return null;
}

/**
 * Matches a raw Arabic option label from a spreadsheet cell to an allowed option ID.
 * Tries exact normalized match first, then prefix before `—` (for specialty labels).
 */
export function matchOptionName(
  raw: string,
  allowedOptions: Array<{ id: number; nameAr: string }>,
): number | null {
  const normRaw = normalizeArabic(raw);
  if (!normRaw) return null;

  for (const opt of allowedOptions) {
    if (normalizeArabic(opt.nameAr) === normRaw) {
      return opt.id;
    }
  }

  const shortMatches = allowedOptions.filter((opt) => {
    const base = opt.nameAr.split('—')[0]?.trim() ?? opt.nameAr;
    return normalizeArabic(base) === normRaw;
  });

  if (shortMatches.length === 1) {
    return shortMatches[0]!.id;
  }

  return null;
}
