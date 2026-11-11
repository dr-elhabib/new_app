/**
 * Arabic text normalisation for fuzzy matching across Ministry spreadsheets (1.13).
 * Applies:
 * 1. Unicode NFKC
 * 2. Strip diacritics (tashkeel) and tatweel
 * 3. Letter normalization (alif variants -> ا, ى -> ي, ة -> ه, ؤ -> و, ئ -> ي)
 * 4. Arabic-Indic digits -> ASCII digits
 * 5. Whitespace collapse, trim, lowercase
 */
export function normalizeArabic(s: string): string {
  if (!s) return '';
  let out = s.normalize('NFKC');
  // Remove diacritics (fathatan..sukun, dagger alif) and tatweel (kashida)
  out = out.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
  // Normalize letters
  out = out
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
  // Arabic-Indic digits ٠-٩ -> 0-9
  out = out.replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48));
  // Eastern Arabic-Indic digits ۰-۹ -> 0-9
  out = out.replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48));
  // Collapse whitespace, trim, lowercase
  out = out.replace(/\s+/g, ' ').trim().toLowerCase();
  // Attach proclitic conjunction waw (e.g. "و اللقب" -> "واللقب")
  out = out.replace(/(^|\s)و\s+/g, '$1و');
  return out;
}

/**
 * Normalise a person's name: normalizeArabic + remove hyphens, dots, and apostrophes.
 */
export function normalizeName(s: string): string {
  if (!s) return '';
  let out = normalizeArabic(s);
  out = out.replace(/[-.']/g, ' ');
  out = out.replace(/\s+/g, ' ').trim();
  return out;
}
