/**
 * Parse a decimal number from Ministry spreadsheet cells.
 * Accepts numbers and strings with comma (,) or dot (.) decimal marks.
 * Empty, null, or undefined returns null.
 * Invalid non-numeric values return NaN.
 */
export function parseDecimal(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') {
    return Number.isFinite(v) ? v : NaN;
  }
  if (typeof v === 'string') {
    const s = v.trim();
    if (s === '') return null;
    const normalized = s.replace(/,/g, '.');
    const num = Number(normalized);
    return Number.isFinite(num) ? num : NaN;
  }
  return NaN;
}

/**
 * Parse date from Excel cell which may be a serial number (e.g. 39500),
 * an Algerian format string (DD/MM/YYYY), or a Date instance.
 */
/** Excel's day 1 is 1900-01-01 but it counts a non-existent 29 Feb 1900, so serials after it count from 1899-12-30. */
export function parseExcelDate(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return parseDmyDate(v);
  if (typeof v === 'number' && Number.isFinite(v) && v > 1000 && v < 150000) {
    const epoch = new Date(Date.UTC(1899, 11, 30));
    const dt = new Date(epoch.getTime() + Math.round(v) * 86400000);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof v === 'string') {
    const s = v.trim();
    if (/^\d{4,6}$/.test(s)) {
      const num = Number(s);
      if (num > 1000 && num < 150000) {
        const epoch = new Date(Date.UTC(1899, 11, 30));
        const dt = new Date(epoch.getTime() + num * 86400000);
        const y = dt.getUTCFullYear();
        const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const d = String(dt.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    }
    return parseDmyDate(s);
  }
  return null;
}

/**
 * Parse dates in Algerian formats (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, or Date object).
 * Returns strict ISO YYYY-MM-DD or null if invalid or impossible calendar date (e.g. 31/02).
 */
export function parseDmyDate(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    const y = v.getUTCFullYear();
    const m = String(v.getUTCMonth() + 1).padStart(2, '0');
    const d = String(v.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof v === 'string') {
    const s = v.trim();
    let y: number, m: number, d: number;
    const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmy) {
      d = Number(dmy[1]);
      m = Number(dmy[2]);
      y = Number(dmy[3]);
    } else {
      const ymd = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
      if (ymd) {
        y = Number(ymd[1]);
        m = Number(ymd[2]);
        d = Number(ymd[3]);
      } else {
        return null;
      }
    }

    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
      return null;
    }
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return null;
}

/**
 * Flattens ExcelJS and raw values into trimmed text:
 * handles richText, formula result, Date, and primitives.
 */
export function cellText(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    const obj = v as Record<string, unknown>;
    if (Array.isArray(obj.richText)) {
      return (obj.richText as Array<{ text?: string }>)
        .map((part) => part.text ?? '')
        .join('')
        .trim();
    }
    if ('formula' in obj && 'result' in obj) {
      return cellText(obj.result);
    }
    if (v instanceof Date) {
      return parseDmyDate(v) ?? '';
    }
    if ('text' in obj) {
      return String(obj.text ?? '').trim();
    }
  }
  return String(v).trim();
}
