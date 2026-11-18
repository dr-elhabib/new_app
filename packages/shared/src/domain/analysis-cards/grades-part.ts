import {
  type AggregatedGradesData,
  type BandKey,
  bandOf,
  type CardComputeInput,
  type CardPart,
  type CardPartProducer,
  GRADE_BANDS,
  type PartsByEntity,
  type StudentGradesData,
  type SubjectGradesData,
} from '../../schemas/analysis-cards';

/**
 * GRADES card part: origin-style statistical tables per entity.
 * Pure: no database, no "today". Null marks (absent) are excluded exactly like
 * `calculatePastSchooling` does; a student with no present marks has null averages.
 */

const TERMS = ['T1', 'T2', 'T3'] as const;
const PASS_MARK = 10;

type Student = CardComputeInput['students'][number];
type ClassInfo = CardComputeInput['classes'][number];
type Bands = Record<BandKey, { count: number; pct: number }>;

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

const isMark = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/** Subject codes: those named first (in given order), then any found only in marks. */
function subjectCodes(input: CardComputeInput): string[] {
  const codes = new Set(Object.keys(input.subjectNamesAr));
  for (const s of input.students) {
    for (const t of TERMS) for (const code of Object.keys(s.marksByTerm[t] ?? {})) codes.add(code);
  }
  return [...codes];
}

function subjectAverageOf(student: Student, code: string): number | null {
  const present: number[] = [];
  for (const t of TERMS) {
    const m = student.marksByTerm[t]?.[code];
    if (isMark(m)) present.push(m);
  }
  return mean(present);
}

function generalAverageOf(student: Student, codes: string[]): number | null {
  const avgs: number[] = [];
  for (const code of codes) {
    const a = subjectAverageOf(student, code);
    if (a !== null) avgs.push(a);
  }
  return mean(avgs);
}

function emptyBands(): Bands {
  return Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as Bands;
}

/** Bands over a list of subject averages (students without the subject are excluded by the caller). */
function bandsOf(averages: number[]): Bands {
  const bands = emptyBands();
  for (const a of averages) bands[bandOf(a)].count += 1;
  if (averages.length > 0) {
    for (const key of Object.keys(bands) as BandKey[]) {
      bands[key].pct = (bands[key].count / averages.length) * 100;
    }
  }
  return bands;
}

function aggregate(
  students: Student[],
  codes: string[],
  names: Record<string, string>,
): AggregatedGradesData {
  const generals: number[] = [];
  for (const s of students) {
    const g = generalAverageOf(s, codes);
    if (g !== null) generals.push(g);
  }
  return {
    overallAverage: mean(generals),
    totalStudents: students.length,
    achieversCount: generals.filter((g) => g >= PASS_MARK).length,
    subjects: codes.map((code) => {
      const avgs = students
        .map((s) => subjectAverageOf(s, code))
        .filter((a): a is number => a !== null);
      return {
        subjectCode: code,
        nameAr: names[code] ?? code,
        subjectAverage: mean(avgs),
        bands: bandsOf(avgs),
      };
    }),
  };
}

function studentData(
  student: Student,
  codes: string[],
  names: Record<string, string>,
): StudentGradesData {
  const present = codes.filter((code) => TERMS.some((t) => code in (student.marksByTerm[t] ?? {})));
  return {
    subjects: present.map((code) => ({
      subjectCode: code,
      nameAr: names[code] ?? code,
      marks: Object.fromEntries(
        TERMS.map((t) => {
          const m = student.marksByTerm[t]?.[code];
          return [t, isMark(m) ? m : null];
        }),
      ),
      average: subjectAverageOf(student, code),
    })),
    generalAverage: generalAverageOf(student, codes),
  };
}

function subjectData(
  code: string,
  input: CardComputeInput,
  studentsByClass: Map<number, Student[]>,
): SubjectGradesData {
  return {
    subjectCode: code,
    nameAr: input.subjectNamesAr[code] ?? code,
    classes: input.classes.map((c) => {
      const avgs = (studentsByClass.get(c.id) ?? [])
        .map((s) => subjectAverageOf(s, code))
        .filter((a): a is number => a !== null);
      return {
        classId: c.id,
        classLabel: c.label,
        levelLabel: c.levelLabel,
        studentCount: avgs.length,
        average: mean(avgs),
        bands: bandsOf(avgs),
      };
    }),
  };
}

const TITLE_AR = 'النتائج الدراسية';

export const gradesPart: CardPartProducer = {
  key: 'GRADES',
  titleAr: TITLE_AR,
  scopes: ['STUDENT', 'CLASS', 'LEVEL', 'SUBJECT', 'SPECIALTY', 'ESTABLISHMENT'],
  order: 1,
  produce(input: CardComputeInput): PartsByEntity {
    const codes = subjectCodes(input);
    const names = input.subjectNamesAr;
    const part = (data: unknown): CardPart => ({
      key: 'GRADES',
      titleAr: TITLE_AR,
      order: 1,
      data,
    });

    const studentsByClass = new Map<number, Student[]>();
    for (const s of input.students) {
      const list = studentsByClass.get(s.classId);
      if (list) list.push(s);
      else studentsByClass.set(s.classId, [s]);
    }
    const studentsOf = (classes: ClassInfo[]): Student[] =>
      classes.flatMap((c) => studentsByClass.get(c.id) ?? []);

    const students: Record<number, CardPart> = {};
    for (const s of input.students) students[s.id] = part(studentData(s, codes, names));

    const classes: Record<number, CardPart> = {};
    const byLevel = new Map<number, ClassInfo[]>();
    const bySpecialty = new Map<number, ClassInfo[]>();
    for (const c of input.classes) {
      classes[c.id] = part(aggregate(studentsByClass.get(c.id) ?? [], codes, names));
      const lv = byLevel.get(c.levelId);
      if (lv) lv.push(c);
      else byLevel.set(c.levelId, [c]);
      if (c.isSecondary && c.specialtyId !== null) {
        const sp = bySpecialty.get(c.specialtyId);
        if (sp) sp.push(c);
        else bySpecialty.set(c.specialtyId, [c]);
      }
    }

    const levels: Record<number, CardPart> = {};
    for (const [id, cs] of byLevel) levels[id] = part(aggregate(studentsOf(cs), codes, names));
    const specialties: Record<number, CardPart> = {};
    for (const [id, cs] of bySpecialty) specialties[id] = part(aggregate(studentsOf(cs), codes, names));

    const subjects: Record<string, CardPart> = {};
    for (const code of codes) subjects[code] = part(subjectData(code, input, studentsByClass));

    return {
      students,
      classes,
      levels,
      subjects,
      specialties,
      establishment: part(aggregate(studentsOf(input.classes), codes, names)),
    };
  },
};
