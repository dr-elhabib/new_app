import type {
  CardComputeInput,
  CardPart,
  CardPartProducer,
  CaseworkSummaryPartData,
  PartsByEntity,
} from '../../schemas/analysis-cards';

const TITLE_AR = 'حوصلة المقابلات والمتابعات';
const TERMS = ['T1', 'T2', 'T3'] as const;

type InterviewItem = NonNullable<CardComputeInput['interviews']>[number];
type FollowUpItem = NonNullable<CardComputeInput['followUps']>[number];

function summarize(
  interviews: Iterable<InterviewItem>,
  followUps: Iterable<FollowUpItem>,
): CaseworkSummaryPartData {
  let interviewsTotal = 0;
  let interviewsDone = 0;
  let interviewsScheduled = 0;
  let interviewsInProgress = 0;
  let interviewsCancelled = 0;

  for (const iv of interviews) {
    interviewsTotal++;
    if (iv.status === 'DONE') interviewsDone++;
    else if (iv.status === 'SCHEDULED') interviewsScheduled++;
    else if (iv.status === 'IN_PROGRESS') interviewsInProgress++;
    else if (iv.status === 'CANCELLED') interviewsCancelled++;
  }

  let followUpsTotal = 0;
  let followUpsOpen = 0;
  let followUpsResolved = 0;
  let followUpsReferred = 0;

  for (const fu of followUps) {
    followUpsTotal++;
    if (fu.status === 'OPEN') followUpsOpen++;
    else if (fu.status === 'RESOLVED') followUpsResolved++;
    else if (fu.status === 'REFERRED') followUpsReferred++;
  }

  return {
    interviewsTotal,
    interviewsDone,
    interviewsScheduled,
    interviewsInProgress,
    interviewsCancelled,
    followUpsTotal,
    followUpsOpen,
    followUpsResolved,
    followUpsReferred,
  };
}

function addToBucket<K, T extends { id: number }>(
  buckets: Map<K, Map<number, T>>,
  key: K,
  item: T,
) {
  let map = buckets.get(key);
  if (!map) {
    map = new Map();
    buckets.set(key, map);
  }
  map.set(item.id, item);
}

/**
 * CASEWORK_SUMMARY card part: summarizes interviews and follow-ups at the top of every card
 * across all six scopes (student, class, level, subject, specialty, establishment).
 */
export const caseworkSummaryPart: CardPartProducer = {
  key: 'CASEWORK_SUMMARY',
  titleAr: TITLE_AR,
  scopes: ['STUDENT', 'CLASS', 'LEVEL', 'SUBJECT', 'SPECIALTY', 'ESTABLISHMENT'],
  order: 0,
  produce(input: CardComputeInput): PartsByEntity {
    const interviews = input.interviews ?? [];
    const followUps = input.followUps ?? [];

    const part = (data: CaseworkSummaryPartData): CardPart => ({
      key: 'CASEWORK_SUMMARY',
      titleAr: TITLE_AR,
      order: 0,
      data,
    });

    const classById = new Map(input.classes.map((c) => [c.id, c]));
    const studentById = new Map(input.students.map((s) => [s.id, s]));

    // Map each subject code to the students who have marks recorded in that subject.
    const subjectCodes = new Set(Object.keys(input.subjectNamesAr));
    const subjectsByStudent = new Map<number, Set<string>>();
    for (const st of input.students) {
      const codes = new Set<string>();
      for (const term of TERMS) {
        for (const code of Object.keys(st.marksByTerm[term] ?? {})) {
          subjectCodes.add(code);
          codes.add(code);
        }
      }
      subjectsByStudent.set(st.id, codes);
    }

    const ivByStudent = new Map<number, Map<number, InterviewItem>>();
    const ivByClass = new Map<number, Map<number, InterviewItem>>();
    const ivByLevel = new Map<number, Map<number, InterviewItem>>();
    const ivBySpecialty = new Map<number, Map<number, InterviewItem>>();
    const ivBySubject = new Map<string, Map<number, InterviewItem>>();

    const fuByStudent = new Map<number, Map<number, FollowUpItem>>();
    const fuByClass = new Map<number, Map<number, FollowUpItem>>();
    const fuByLevel = new Map<number, Map<number, FollowUpItem>>();
    const fuBySpecialty = new Map<number, Map<number, FollowUpItem>>();
    const fuBySubject = new Map<string, Map<number, FollowUpItem>>();

    const distribute = <T extends { id: number; studentIds: number[] }>(
      items: T[],
      byStudent: Map<number, Map<number, T>>,
      byClass: Map<number, Map<number, T>>,
      byLevel: Map<number, Map<number, T>>,
      bySpecialty: Map<number, Map<number, T>>,
      bySubject: Map<string, Map<number, T>>,
    ) => {
      for (const item of items) {
        for (const sid of item.studentIds) {
          addToBucket(byStudent, sid, item);
          const st = studentById.get(sid);
          if (!st) continue;
          const cl = classById.get(st.classId);
          if (cl) {
            addToBucket(byClass, cl.id, item);
            addToBucket(byLevel, cl.levelId, item);
            if (cl.isSecondary && cl.specialtyId !== null) {
              addToBucket(bySpecialty, cl.specialtyId, item);
            }
          }
          for (const code of subjectsByStudent.get(sid) ?? []) {
            addToBucket(bySubject, code, item);
          }
        }
      }
    };

    distribute(interviews, ivByStudent, ivByClass, ivByLevel, ivBySpecialty, ivBySubject);
    distribute(followUps, fuByStudent, fuByClass, fuByLevel, fuBySpecialty, fuBySubject);

    const buildRecord = <K extends string | number>(
      keys: Iterable<K>,
      ivMap: Map<K, Map<number, InterviewItem>>,
      fuMap: Map<K, Map<number, FollowUpItem>>,
    ): Record<string, CardPart> => {
      const out: Record<string, CardPart> = {};
      for (const k of keys) {
        out[String(k)] = part(
          summarize(ivMap.get(k)?.values() ?? [], fuMap.get(k)?.values() ?? []),
        );
      }
      return out;
    };

    const levelIds = new Set(input.classes.map((c) => c.levelId));
    const specialtyIds = new Set(
      input.classes
        .filter((c) => c.isSecondary && c.specialtyId !== null)
        .map((c) => c.specialtyId as number),
    );

    return {
      students: buildRecord(
        input.students.map((s) => s.id),
        ivByStudent,
        fuByStudent,
      ) as Record<number, CardPart>,
      classes: buildRecord(
        input.classes.map((c) => c.id),
        ivByClass,
        fuByClass,
      ) as Record<number, CardPart>,
      levels: buildRecord(levelIds, ivByLevel, fuByLevel) as Record<number, CardPart>,
      specialties: buildRecord(specialtyIds, ivBySpecialty, fuBySpecialty) as Record<number, CardPart>,
      subjects: buildRecord(subjectCodes, ivBySubject, fuBySubject),
      establishment: part(summarize(interviews, followUps)),
    };
  },
};
