export type SpecialTag =
  | 'MISSING_MARK'
  | 'REPEATER'
  | 'LEAVER'
  | 'TWIN_A'
  | 'TWIN_B'
  | 'ALEF_VARIANT'
  | 'AGE_EDGE';

export interface GoldenSchool {
  schoolType: 'MIDDLE';
  schoolYearLabel: '2026/2027';
  referenceDate: '2026-12-31';
  subjects: { code: string; nameAr: string; coefficient: number }[];
  classes: { code: string; level: '3AM' | '4AM' }[];
  students: {
    id: number;
    classCode: string;
    fullName: string;
    birthDate: string;
    sex: 'M' | 'F';
    repeating: boolean;
    leftOn: string | null;
    tag?: SpecialTag;
  }[];
  grades: { studentId: number; subject: string; term: 'T1' | 'T2' | 'T3'; mark: number }[];
  lastYearGrades: { studentId: number; subject: string; term: 'ANNUAL'; mark: number }[];
  streams: { code: 'SCI' | 'LET'; nameAr: string }[];
  wishes: { studentId: number; ranked: ('SCI' | 'LET')[] }[];
  /** Last school year: the 4AM students (120..149) were in 3AM1 (120..134) and 3AM2 (135..149). */
  lastYearClasses: { code: string; level: '3AM' }[];
  lastYearEnrollments: { studentId: number; classCode: string }[];
  /** Two MATH professors last year, one per class (MATH means 12.47 in 3AM1, 12.07 in 3AM2). */
  lastYearAssignments: { professorKey: string; fullName: string; subject: string; classCode: string }[];
}

const subjects = [
  { code: 'AR', nameAr: 'اللغة العربية', coefficient: 5 },
  { code: 'MATH', nameAr: 'الرياضيات', coefficient: 4 },
  { code: 'FR', nameAr: 'اللغة الفرنسية', coefficient: 3 },
  { code: 'EN', nameAr: 'اللغة الإنجليزية', coefficient: 2 },
  { code: 'PHY', nameAr: 'العلوم الفيزيائية والتكنولوجيا', coefficient: 2 },
  { code: 'SVT', nameAr: 'علوم الطبيعة والحياة', coefficient: 2 },
  { code: 'HG', nameAr: 'التاريخ والجغرافيا', coefficient: 2 },
  { code: 'ISL', nameAr: 'التربية الإسلامية', coefficient: 2 },
  { code: 'CIV', nameAr: 'التربية المدنية', coefficient: 1 },
];

const classes = [
  { code: '4AM1' as const, level: '4AM' as const },
  { code: '4AM2' as const, level: '4AM' as const },
  { code: '3AM1' as const, level: '3AM' as const },
  { code: '3AM2' as const, level: '3AM' as const },
];

const streams = [
  { code: 'SCI' as const, nameAr: 'جذع مشترك علوم وتكنولوجيا' },
  { code: 'LET' as const, nameAr: 'جذع مشترك آداب' },
];

function buildGoldenSchool(): GoldenSchool {
  const students: GoldenSchool['students'] = [];

  for (let i = 0; i < 60; i++) {
    const id = 120 + i;
    let classCode: string;
    if (id <= 134) classCode = '4AM1';
    else if (id <= 149) classCode = '4AM2';
    else if (id <= 164) classCode = '3AM1';
    else classCode = '3AM2';

    const is4AM = id <= 149;
    const defaultBirthYear = is4AM ? 2011 : 2012;
    const birthDay = String((i % 26) + 1).padStart(2, '0');
    let birthDate = `${defaultBirthYear}-04-${birthDay}`;
    let fullName = `تلميذ ${id}`;
    let repeating = false;
    let leftOn: string | null = null;
    let tag: SpecialTag | undefined;

    // Special tags
    if (id === 120) {
      tag = 'MISSING_MARK';
      fullName = 'أحمد بن زهرة';
    } else if (id === 121) {
      tag = 'REPEATER';
      repeating = true;
      fullName = 'سمير بلخير';
    } else if (id === 140) {
      tag = 'LEAVER';
      leftOn = '2027-01-15';
      fullName = 'خالد قوادري';
    } else if (id === 150) {
      tag = 'TWIN_A';
      fullName = 'يوسف بن علي';
      birthDate = '2012-03-10';
    } else if (id === 151) {
      tag = 'TWIN_B';
      fullName = 'يُوسُف  بن-علي';
      birthDate = '2012-03-11';
    } else if (id === 170) {
      tag = 'ALEF_VARIANT';
      fullName = 'إيمان';
      birthDate = '2012-05-15';
    } else if (id === 175) {
      tag = 'AGE_EDGE';
      fullName = 'طارق حمودي';
      birthDate = '2011-12-31';
    }

    students.push({
      id,
      classCode,
      fullName,
      birthDate,
      sex: i % 2 === 0 ? 'M' : 'F',
      repeating,
      leftOn,
      tag,
    });
  }

  // Grades: mark(i, s, t) = ((i * 7 + s * 3 + t * 5) % 13) + 6
  const terms = ['T1', 'T2', 'T3'] as const;
  const grades: GoldenSchool['grades'] = [];

  for (let i = 0; i < 60; i++) {
    const studentId = 120 + i;
    for (let s = 0; s < subjects.length; s++) {
      const subject = subjects[s]!;
      for (let t = 0; t < terms.length; t++) {
        const term = terms[t]!;
        // Missing mark: 120 MATH in T1
        if (studentId === 120 && subject.code === 'MATH' && term === 'T1') {
          continue;
        }
        // Leaver: 140 has T1 marks only
        if (studentId === 140 && (term === 'T2' || term === 'T3')) {
          continue;
        }

        const mark = ((i * 7 + s * 3 + t * 5) % 13) + 6;
        grades.push({
          studentId,
          subject: subject.code,
          term,
          mark,
        });
      }
    }
  }

  // Last year grades (4AM only: ids 120..149)
  const lastYearGrades: GoldenSchool['lastYearGrades'] = [];
  for (let i = 0; i < 30; i++) {
    const studentId = 120 + i;
    for (let s = 0; s < subjects.length; s++) {
      const subject = subjects[s]!;
      const mark = ((i * 5 + s * 7) % 13) + 6;
      lastYearGrades.push({
        studentId,
        subject: subject.code,
        term: 'ANNUAL',
        mark,
      });
    }
  }

  // Wishes: 4AM only (ids 120..149), except id 122
  const wishes: GoldenSchool['wishes'] = [];
  for (let i = 0; i < 30; i++) {
    const studentId = 120 + i;
    if (studentId === 122) continue; // missing wish
    wishes.push({
      studentId,
      ranked: i % 2 === 0 ? ['SCI', 'LET'] : ['LET', 'SCI'],
    });
  }

  const lastYearClasses: GoldenSchool['lastYearClasses'] = [
    { code: '3AM1', level: '3AM' },
    { code: '3AM2', level: '3AM' },
  ];
  const lastYearEnrollments: GoldenSchool['lastYearEnrollments'] = [];
  for (let id = 120; id <= 149; id++) {
    lastYearEnrollments.push({ studentId: id, classCode: id <= 134 ? '3AM1' : '3AM2' });
  }
  const lastYearAssignments: GoldenSchool['lastYearAssignments'] = [
    { professorKey: 'MATH_A', fullName: 'أستاذ الرياضيات أ', subject: 'MATH', classCode: '3AM1' },
    { professorKey: 'MATH_B', fullName: 'أستاذ الرياضيات ب', subject: 'MATH', classCode: '3AM2' },
  ];

  return {
    lastYearClasses,
    lastYearEnrollments,
    lastYearAssignments,
    schoolType: 'MIDDLE',
    schoolYearLabel: '2026/2027',
    referenceDate: '2026-12-31',
    subjects,
    classes,
    students,
    grades,
    lastYearGrades,
    streams,
    wishes,
  };
}

export const goldenSchool: GoldenSchool = buildGoldenSchool();
