export interface ClassCompleteness {
  classId: number;
  subjectsComplete: number;
  subjectsTotal: number;
  percent: number;
  missingSubjects: string[];
}

/** `GET /grades/completeness`: whether the term is locked, and how complete each class is. */
export interface GradeCompletenessView {
  locked: boolean;
  classes: Array<ClassCompleteness & { classCode: string }>;
}

export function completeness(
  expected: Array<{ classId: number; subjects: string[]; students: number }>,
  present: Array<{ classId: number; subjectCode: string; count: number }>,
): ClassCompleteness[] {
  const presentMap = new Map<string, number>();
  for (const p of present) {
    presentMap.set(`${p.classId}:${p.subjectCode}`, p.count);
  }

  return expected.map((exp) => {
    const missingSubjects: string[] = [];
    const subjectsTotal = exp.subjects.length;

    for (const sub of exp.subjects) {
      const count = presentMap.get(`${exp.classId}:${sub}`) ?? 0;
      if (exp.students > 0 && count < exp.students) {
        missingSubjects.push(sub);
      }
    }

    const subjectsComplete = subjectsTotal - missingSubjects.length;
    const percent =
      subjectsTotal === 0 ? 0 : Math.round((subjectsComplete / subjectsTotal) * 100);

    return {
      classId: exp.classId,
      subjectsComplete,
      subjectsTotal,
      percent,
      missingSubjects,
    };
  });
}
