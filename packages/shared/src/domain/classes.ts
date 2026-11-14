import { normalizeArabic } from '../text/normalize';
import { Level } from './enums';

export interface ParsedClassCode {
  code: string;
  level: Level;
  stream: string | null;
}

const YEAR_ARABIC_MAP: Record<string, string> = {
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  اولى: '1',
  أولى: '1',
  ثانية: '2',
  ثانيه: '2',
  ثالثة: '3',
  ثالثه: '3',
  رابعة: '4',
  رابعه: '4',
  خامسة: '5',
  خامسه: '5',
};

export function parseClassCode(raw: string): ParsedClassCode | null {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;

  // 1. Direct Latin format, e.g. "1AS3", "4AM2", "1AP1", "1AS-ST1", "2AS-SE1"
  const latinMatch = s.match(/^([1-5])\s*(AP|AM|AS)(?:-([A-Z]+))?\s*(\d+)$/i);
  if (latinMatch) {
    const year = latinMatch[1]!;
    const type = latinMatch[2]!.toUpperCase();
    const stream = latinMatch[3] ? latinMatch[3].toUpperCase() : null;
    const num = String(parseInt(latinMatch[4]!, 10));
    const levelKey = `${year}${type}` as Level;
    const streamCode = stream ? `-${stream}` : '';
    return {
      code: `${year}${type}${streamCode}${num}`,
      level: levelKey,
      stream,
    };
  }

  // 2. Middle school Arabic (e.g. "4 م 2", "4 متوسط 2", "رابعة متوسط 01")
  const middleMatch = s.match(
    /^(1|2|3|4|اولى|أولى|ثانية|ثانيه|ثالثة|ثالثه|رابعة|رابعه)\s*(?:م|متوسط(?:ة)?)\s*(\d+)$/,
  );
  if (middleMatch) {
    const year = YEAR_ARABIC_MAP[middleMatch[1]!]!;
    const num = String(parseInt(middleMatch[2]!, 10));
    const level = `${year}AM` as Level;
    return {
      code: `${year}AM${num}`,
      level,
      stream: null,
    };
  }

  // 3. Primary school Arabic (e.g. "1 أ 2", "3 ابتدائي 1")
  const primaryMatch = s.match(
    /^(1|2|3|4|5|اولى|أولى|ثانية|ثانيه|ثالثة|ثالثه|رابعة|رابعه|خامسة|خامسه)\s*(?:أ|إ|ا|ابتدائي(?:ة)?)\s*(\d+)$/,
  );
  if (primaryMatch) {
    const year = YEAR_ARABIC_MAP[primaryMatch[1]!]!;
    const num = String(parseInt(primaryMatch[2]!, 10));
    const level = `${year}AP` as Level;
    return {
      code: `${year}AP${num}`,
      level,
      stream: null,
    };
  }

  // 4. Secondary school Arabic (e.g. "1 ج م ع ت 3", "أولى ثانوي جذع مشترك علوم 3", "2 ع ت 1", "1جدع مشترك علوم وتكنولوجي 1")
  const secMatch = s.match(
    /^(1|2|3|اولى|أولى|ثانية|ثانيه|ثالثة|ثالثه)(?:\s*(?:ثانوي(?:ة)?|ث))?\s*(.+?)\s*(\d+)$/,
  );
  if (secMatch) {
    const year = YEAR_ARABIC_MAP[secMatch[1]!]!;
    const middlePart = secMatch[2]!.trim();
    const num = String(parseInt(secMatch[3]!, 10));
    const level = `${year}AS` as Level;

    const normMiddle = normalizeArabic(middlePart).replace(/جدع/g, 'جذع').replace(/\s+/g, ' ');
    let stream: string | null = null;

    if (
      normMiddle === 'ج م ع ت' ||
      normMiddle.includes('جذع مشترك علوم') ||
      normMiddle.includes('علوم وتكنولوجيا') ||
      normMiddle.includes('علوم وتكنولوجي')
    ) {
      stream = 'ST';
    } else if (
      normMiddle === 'ج م ا' ||
      normMiddle === 'ج م اداب' ||
      normMiddle.includes('جذع مشترك اداب') ||
      normMiddle.includes('جذع مشترك آداب')
    ) {
      stream = 'L';
    } else if (
      normMiddle === 'ع ت' ||
      normMiddle.includes('علوم تجريبية') ||
      normMiddle.includes('علوم تجريبيه')
    ) {
      stream = 'SE';
    } else if (normMiddle === 'ر' || normMiddle.includes('رياضيات')) {
      stream = 'M';
    } else if (normMiddle === 'ت ر' || normMiddle.includes('تقني رياضي')) {
      stream = 'TM';
    } else if (normMiddle === 'ت ا' || normMiddle.includes('تسيير واقتصاد')) {
      stream = 'GE';
    } else if (
      normMiddle === 'ا ف' ||
      normMiddle.includes('اداب وفلسفة') ||
      normMiddle.includes('اداب وفلسفه')
    ) {
      stream = 'LP';
    } else if (
      normMiddle === 'ل ا' ||
      normMiddle.includes('لغات اجنبية') ||
      normMiddle.includes('لغات اجنبيه')
    ) {
      stream = 'LE';
    }

    const hasExplicitSecondaryWord = /(?:^|\s)(?:ثانوي(?:ة)?|ث)(?:\s|$)/.test(s);
    if (!stream && !hasExplicitSecondaryWord) {
      return null;
    }

    const streamCode = stream ? `-${stream}` : '';
    return {
      code: `${year}AS${streamCode}${num}`,
      level,
      stream,
    };
  }

  // 5. Simple secondary "1 ثانوي 3" or "2 ث 1" without stream
  const secSimpleMatch = s.match(
    /^(1|2|3|اولى|أولى|ثانية|ثانيه|ثالثة|ثالثه)\s*(?:ثانوي(?:ة)?|ث)\s*(\d+)$/,
  );
  if (secSimpleMatch) {
    const year = YEAR_ARABIC_MAP[secSimpleMatch[1]!]!;
    const num = String(parseInt(secSimpleMatch[2]!, 10));
    const level = `${year}AS` as Level;
    return {
      code: `${year}AS${num}`,
      level,
      stream: null,
    };
  }

  return null;
}
