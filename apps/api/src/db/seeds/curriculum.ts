import { sql } from 'drizzle-orm';
import type { Database } from '../client';
import { levels, streams, specialties, curriculum } from '../schema/index';

export const LEVELS_SEED = [
  { code: '1AP', nameAr: 'أولى ابتدائي', schoolType: 'PRIMARY' as const, orderIndex: 1 },
  { code: '2AP', nameAr: 'ثانية ابتدائي', schoolType: 'PRIMARY' as const, orderIndex: 2 },
  { code: '3AP', nameAr: 'ثالثة ابتدائي', schoolType: 'PRIMARY' as const, orderIndex: 3 },
  { code: '4AP', nameAr: 'رابعة ابتدائي', schoolType: 'PRIMARY' as const, orderIndex: 4 },
  { code: '5AP', nameAr: 'خامسة ابتدائي', schoolType: 'PRIMARY' as const, orderIndex: 5 },
  { code: '1AM', nameAr: 'أولى متوسط', schoolType: 'MIDDLE' as const, orderIndex: 6 },
  { code: '2AM', nameAr: 'ثانية متوسط', schoolType: 'MIDDLE' as const, orderIndex: 7 },
  { code: '3AM', nameAr: 'ثالثة متوسط', schoolType: 'MIDDLE' as const, orderIndex: 8 },
  { code: '4AM', nameAr: 'رابعة متوسط', schoolType: 'MIDDLE' as const, orderIndex: 9 },
  { code: '1AS', nameAr: 'أولى ثانوي', schoolType: 'SECONDARY' as const, orderIndex: 10 },
  { code: '2AS', nameAr: 'ثانية ثانوي', schoolType: 'SECONDARY' as const, orderIndex: 11 },
  { code: '3AS', nameAr: 'ثالثة ثانوي', schoolType: 'SECONDARY' as const, orderIndex: 12 },
];

export const STREAMS_SEED = [
  { code: 'ST', nameAr: 'جذع مشترك علوم وتكنولوجيا' },
  { code: 'L', nameAr: 'جذع مشترك آداب' },
  { code: 'SE', nameAr: 'علوم تجريبية' },
  { code: 'M', nameAr: 'رياضيات' },
  { code: 'TM', nameAr: 'الهندسة' },
  { code: 'GE', nameAr: 'تسيير واقتصاد' },
  { code: 'LP', nameAr: 'آداب وفلسفة' },
  { code: 'LE', nameAr: 'لغات أجنبية' },
];

export const SPECIALTIES_SEED = [
  {
    code: 'ENG_CIV',
    streamCode: 'TM',
    nameAr: 'هندسة مدنية',
    nameVariants: ['هندسة مدنية', 'مدنية', 'ه م'],
    orderIndex: 1,
  },
  {
    code: 'ENG_ELEC',
    streamCode: 'TM',
    nameAr: 'هندسة كهربائية',
    nameVariants: ['هندسة كهربائية', 'كهربائية', 'كهرباء', 'ه ك'],
    orderIndex: 2,
  },
  {
    code: 'ENG_MEC',
    streamCode: 'TM',
    nameAr: 'هندسة ميكانيكية',
    nameVariants: ['هندسة ميكانيكية', 'ميكانيكية', 'ميكانيك', 'ه مك'],
    orderIndex: 3,
  },
  {
    code: 'ENG_PROC',
    streamCode: 'TM',
    nameAr: 'هندسة الطرائق',
    nameVariants: ['هندسة الطرائق', 'الطرائق', 'طرائق', 'ه ط'],
    orderIndex: 4,
  },
  {
    code: 'LE_DE',
    streamCode: 'LE',
    nameAr: 'اللغة الألمانية',
    nameVariants: ['ألمانية', 'المانية', 'الماني'],
    orderIndex: 5,
  },
  {
    code: 'LE_ES',
    streamCode: 'LE',
    nameAr: 'اللغة الإسبانية',
    nameVariants: ['إسبانية', 'اسبانية', 'اسباني'],
    orderIndex: 6,
  },
  {
    code: 'LE_IT',
    streamCode: 'LE',
    nameAr: 'اللغة الإيطالية',
    nameVariants: ['إيطالية', 'ايطالية', 'ايطالي'],
    orderIndex: 7,
  },
];

type CurrRow = { subject: string; level: string; stream: string | null; coeff: number };

// Primary: 1AP–2AP (no French), 3AP–5AP (with French)
const PRIMARY_BASE: Array<[string, number]> = [
  ['AR', 3], ['MATH', 2], ['ISL', 1], ['CIV', 1], ['HG', 1],
  ['SVT', 2], ['ART', 1], ['SPORT', 1], ['TAM', 1],
];

const PRIMARY: CurrRow[] = [];
for (const lvl of ['1AP', '2AP', '3AP', '4AP', '5AP']) {
  for (const [sub, coeff] of PRIMARY_BASE) {
    PRIMARY.push({ subject: sub, level: lvl, stream: null, coeff });
  }
  if (lvl >= '3AP') {
    PRIMARY.push({ subject: 'FR', level: lvl, stream: null, coeff: 2 });
  }
}

// Middle: 1AM–4AM, same coefficients across levels
const MIDDLE_SUBJECTS: Array<[string, number]> = [
  ['AR', 3], ['MATH', 3], ['FR', 2], ['EN', 2], ['PHY', 2],
  ['SVT', 2], ['ISL', 2], ['HG', 2], ['CIV', 1], ['TECH', 1],
  ['INFO', 1], ['ART', 1], ['SPORT', 1], ['TAM', 1],
];

const MIDDLE: CurrRow[] = [];
for (const lvl of ['1AM', '2AM', '3AM', '4AM']) {
  for (const [sub, coeff] of MIDDLE_SUBJECTS) {
    MIDDLE.push({ subject: sub, level: lvl, stream: null, coeff });
  }
}

// Secondary — 1AS
const SEC_1AS_ST: Array<[string, number]> = [
  ['MATH', 5], ['PHY', 4], ['SVT', 3], ['AR', 3], ['FR', 2],
  ['EN', 2], ['ISL', 2], ['HG', 2], ['INFO', 2], ['TECH', 2],
  ['SPORT', 1], ['TAM', 1],
];

const SEC_1AS_L: Array<[string, number]> = [
  ['AR', 5], ['FR', 4], ['EN', 3], ['HG', 3], ['ISL', 3],
  ['PHIL', 2], ['MATH', 2], ['SVT', 2], ['PHY', 2],
  ['SPORT', 1], ['TAM', 1],
];

// Secondary — 2AS/3AS per stream: [subject, 2AS_coeff, 3AS_coeff]
const SEC_SE: Array<[string, number, number]> = [
  ['SVT', 5, 6], ['MATH', 4, 5], ['PHY', 4, 5], ['AR', 3, 3],
  ['FR', 2, 3], ['EN', 2, 2], ['PHIL', 2, 2], ['ISL', 2, 2],
  ['HG', 2, 2], ['SPORT', 1, 1], ['TAM', 1, 1], ['INFO', 1, 0],
];

const SEC_M: Array<[string, number, number]> = [
  ['MATH', 5, 7], ['PHY', 4, 5], ['SVT', 3, 4], ['AR', 3, 3],
  ['FR', 2, 3], ['EN', 2, 2], ['PHIL', 2, 2], ['ISL', 2, 2],
  ['HG', 2, 2], ['SPORT', 1, 1], ['TAM', 1, 1], ['INFO', 1, 0],
];

const SEC_TM: Array<[string, number, number]> = [
  ['TECH', 4, 6], ['MATH', 4, 5], ['PHY', 4, 5], ['AR', 3, 3],
  ['FR', 2, 3], ['EN', 2, 2], ['PHIL', 2, 2], ['ISL', 2, 2],
  ['HG', 2, 2], ['SPORT', 1, 1], ['TAM', 1, 1], ['INFO', 1, 0],
];

const SEC_GE: Array<[string, number, number]> = [
  ['ECO', 4, 6], ['GEST', 4, 5], ['MATH', 3, 4], ['AR', 3, 3],
  ['FR', 2, 3], ['EN', 2, 2], ['PHIL', 2, 2], ['ISL', 2, 2],
  ['HG', 2, 2], ['SPORT', 1, 1], ['TAM', 1, 1], ['INFO', 1, 0],
];

const SEC_LP: Array<[string, number, number]> = [
  ['PHIL', 4, 6], ['AR', 4, 5], ['HG', 3, 4], ['FR', 3, 3],
  ['EN', 2, 3], ['ISL', 2, 3], ['MATH', 2, 2], ['SVT', 2, 2],
  ['PHY', 2, 2], ['SPORT', 1, 1], ['TAM', 1, 1],
];

const SEC_LE: Array<[string, number, number]> = [
  ['FR', 4, 5], ['EN', 4, 5], ['AR', 3, 4], ['PHIL', 2, 3],
  ['HG', 2, 3], ['ISL', 2, 2], ['MATH', 2, 2], ['SVT', 2, 2],
  ['PHY', 2, 2], ['SPORT', 1, 1], ['TAM', 1, 1],
];

function expandSecondary(
  data: Array<[string, number, number]>,
  stream: string,
): CurrRow[] {
  const rows: CurrRow[] = [];
  for (const [sub, c2, c3] of data) {
    if (c2 > 0) rows.push({ subject: sub, level: '2AS', stream, coeff: c2 });
    if (c3 > 0) rows.push({ subject: sub, level: '3AS', stream, coeff: c3 });
  }
  return rows;
}

function expand1AS(data: Array<[string, number]>, stream: string): CurrRow[] {
  return data.map(([sub, coeff]) => ({ subject: sub, level: '1AS', stream, coeff }));
}

const ALL_CURRICULUM: CurrRow[] = [
  ...PRIMARY,
  ...MIDDLE,
  ...expand1AS(SEC_1AS_ST, 'ST'),
  ...expand1AS(SEC_1AS_L, 'L'),
  ...expandSecondary(SEC_SE, 'SE'),
  ...expandSecondary(SEC_M, 'M'),
  ...expandSecondary(SEC_TM, 'TM'),
  ...expandSecondary(SEC_GE, 'GE'),
  ...expandSecondary(SEC_LP, 'LP'),
  ...expandSecondary(SEC_LE, 'LE'),
];

export async function seedCurriculum(db: Database): Promise<void> {
  await db.insert(levels).values(LEVELS_SEED).onConflictDoNothing();
  await db
    .insert(streams)
    .values(STREAMS_SEED)
    .onConflictDoUpdate({ target: streams.code, set: { nameAr: sql`excluded.name_ar` } });

  const levelRows = await db.select({ id: levels.id, code: levels.code }).from(levels);
  const levelMap = new Map(levelRows.map((r) => [r.code, r.id]));

  const streamRows = await db.select({ id: streams.id, code: streams.code }).from(streams);
  const streamMap = new Map(streamRows.map((r) => [r.code, r.id]));

  await db
    .insert(specialties)
    .values(
      SPECIALTIES_SEED.map((s) => ({
        code: s.code,
        streamId: streamMap.get(s.streamCode)!,
        nameAr: s.nameAr,
        nameVariants: s.nameVariants,
        orderIndex: s.orderIndex,
      })),
    )
    .onConflictDoUpdate({
      target: specialties.code,
      set: {
        streamId: sql`excluded.stream_id`,
        nameAr: sql`excluded.name_ar`,
        nameVariants: sql`excluded.name_variants`,
        orderIndex: sql`excluded.order_index`,
      },
    });

  const curriculumValues = ALL_CURRICULUM.map((r) => ({
    subjectCode: r.subject,
    levelId: levelMap.get(r.level)!,
    streamId: r.stream ? streamMap.get(r.stream)! : null,
    coefficient: r.coeff,
  }));

  for (const val of curriculumValues) {
    await db.insert(curriculum).values(val).onConflictDoNothing();
  }

  console.log(
    `  Seeded ${LEVELS_SEED.length} levels, ${STREAMS_SEED.length} streams, ${SPECIALTIES_SEED.length} specialties, ${curriculumValues.length} curriculum rows.`,
  );
}
