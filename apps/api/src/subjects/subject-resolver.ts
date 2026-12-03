import { GRADE_IGNORE_COLUMN, normalizeArabic } from '@oriachad/shared';
import type { AliasesService } from '../aliases/aliases.service';
import type { Database } from '../db/client';
import { DEFAULT_SUBJECTS, subjects } from '../db/schema/index';

export const SUBJECT_SYNONYMS: Record<string, string[]> = {
  MATH: ['رياضيات', 'الرياضيات', 'رياضيات عامة', 'math', 'mathematiques', 'mathematics'],
  PHY: [
    'علوم فيزيائية',
    'علوم فيزيائيه',
    'فيزياء',
    'فيزياء وتكنولوجيا',
    'العلوم الفيزيائية',
    'العلوم الفيزيائية والتكنولوجيا',
    'ع الفيزيائية والتكنولوجيا',
    'ع الفيزيائية و التكنولوجيا',
    'physique',
    'physics',
    'phy',
    'phys',
  ],
  SVT: [
    'علوم طبيعية',
    'علوم طبيعيه',
    'علوم الطبيعة والحياة',
    'علوم الطبيعه والحياه',
    'ع الطبيعة والحياة',
    'ع الطبيعة و الحياة',
    'علوم',
    'العلوم الطبيعية',
    'svt',
    'sciences',
  ],
  AR: [
    'لغة عربية',
    'لغة عربيه',
    'اللغة العربية',
    'اللغة العربية وآدابها',
    'اللغة العربية وادابها',
    'اللغة العربية و ادابها',
    'اللغة العربية و آدابها',
    'ادب عربي',
    'عربية',
    'عربيه',
    'arabe',
    'arabic',
    'ar',
    'arab',
  ],
  FR: [
    'لغة فرنسية',
    'لغة فرنسيه',
    'اللغة الفرنسية',
    'فرنسية',
    'فرنسيه',
    'francais',
    'french',
    'fr',
    'fran',
  ],
  EN: [
    'لغة إنجليزية',
    'لغة انجليزية',
    'اللغة الإنجليزية',
    'اللغة الانجليزية',
    'إنجليزية',
    'انجليزية',
    'anglais',
    'english',
    'en',
    'eng',
  ],
  HG: [
    'تاريخ وجغرافيا',
    'التاريخ والجغرافيا',
    'اجتماعيات',
    'الاجتماعيات',
    'تاريخ',
    'جغرافيا',
    'histoire geo',
    'hg',
    'hist',
  ],
  ISL: [
    'تربية إسلامية',
    'تربية اسلامية',
    'التربية الإسلامية',
    'علوم إسلامية',
    'علوم اسلامية',
    'العلوم الإسلامية',
    'اسلامية',
    'education islamique',
    'isl',
    'islam',
  ],
  CIV: ['تربية مدنية', 'التربية المدنية', 'مدنية', 'education civique', 'civ'],
  PHIL: ['فلسفة', 'الفلسفة', 'philosophie', 'phil'],
  TECH: [
    'تكنولوجيا',
    'التكنولوجيا',
    'تكنولوجيا هندسة كهربائية',
    'تكنولوجيا هندسة مدنية',
    'تكنولوجيا هندسة ميكانيكية',
    'تكنولوجيا هندسة طرائق',
    'هندسة كهربائية',
    'هندسة مدنية',
    'هندسة ميكانيكية',
    'هندسة طرائق',
    'technologie',
    'tech',
  ],
  INFO: [
    'معلوماتية',
    'المعلوماتية',
    'اعلام الي',
    'الإعلام الآلي',
    'الاعلام الالي',
    'إعلام آلي',
    'informatique',
    'info',
  ],
  ECO: ['اقتصاد', 'اقتصاد ومانجمنت', 'الاقتصاد والمانجمنت', 'economie', 'eco'],
  GEST: ['قانون', 'تسيير واقتصاد', 'القانون والمالية', 'gestion', 'gest'],
  TAM: ['أمازيغية', 'امازيغية', 'اللغة الأمازيغية', 'tamazight', 'tam'],
  ART: [
    'تربية فنية',
    'التربية الفنية',
    'فنية',
    'الفنية',
    'تربية تشكيلية',
    'التربية التشكيلية',
    'تربية موسيقية',
    'التربية الموسيقية',
    'رسم وموسيقى',
    'التربية التشكيلية والموسيقية',
    'arts',
    'art',
  ],
  SPORT: [
    'تربية بدنية',
    'رياضة',
    'التربية البدنية والرياضية',
    'التربية البدنية و الرياضية',
    'تربية بدنية ورياضية',
    'ت البدنية والرياضية',
    'ت البدنية و الرياضية',
    'ت بدنية ورياضية',
    'ت بدنية و رياضية',
    'ت بدنية',
    'ت. بدنية',
    'eps',
    'sport',
  ],
};

export function cleanSubjectHeader(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/(?:^|\s)[-([]*(?:ف|فصل|الفصل|t|trimestre)\s*[1-3][-)\]]*(?:\s|$)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function resolveSubject(
  raw: string,
  adviserId: number,
  aliases?: AliasesService,
  db?: Database,
): Promise<string | null> {
  if (!raw) return null;
  const stripped = cleanSubjectHeader(raw);
  const clean = stripped || raw.trim();
  const upper = clean.toUpperCase();

  // 1. Direct subject code
  for (const s of DEFAULT_SUBJECTS) {
    if (s.code.toUpperCase() === upper) return s.code;
  }

  // 2. Check synonyms
  const norm = normalizeArabic(clean);
  for (const [code, syns] of Object.entries(SUBJECT_SYNONYMS)) {
    if (syns.some((syn) => normalizeArabic(syn) === norm)) {
      return code;
    }
  }

  // 3. Check alias resolution
  if (aliases) {
    const rawTrimmed = raw.trim();
    const alias =
      (await aliases.resolve(adviserId, 'SUBJECT', clean, db)) ??
      (rawTrimmed !== clean ? await aliases.resolve(adviserId, 'SUBJECT', rawTrimmed, db) : null);
    if (alias) {
      // "Leave this column out" is stored as an alias too.
      if (alias === GRADE_IGNORE_COLUMN) return GRADE_IGNORE_COLUMN;
      const aliasUpper = alias.toUpperCase();
      for (const s of DEFAULT_SUBJECTS) {
        if (s.code.toUpperCase() === aliasUpper) return s.code;
      }
      for (const [code, syns] of Object.entries(SUBJECT_SYNONYMS)) {
        if (syns.some((syn) => normalizeArabic(syn) === normalizeArabic(alias))) {
          return code;
        }
      }
    }
  }

  // 4. Check DB subjects by nameAr
  if (db) {
    const dbSubjects = await db.select().from(subjects);
    for (const s of dbSubjects) {
      if (normalizeArabic(s.nameAr) === norm || s.code.toUpperCase() === upper) {
        return s.code;
      }
    }
  }

  return null;
}
