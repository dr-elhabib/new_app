import type { AnalysisCode, Term } from '@oriachad/shared';

/** Domain event names emitted after a UnitOfWork commits. */
export const DomainEvent = {
  GRADES_COMPLETENESS_CHANGED: 'grades.completeness.changed',
  STUDENTS_IMPORTED: 'students.imported',
  ANALYSIS_SAVED: 'analysis.saved',
  INTERVIEW_DONE: 'interview.done',
  GROUP_CREATED: 'group.created',
  SCREEN_MUTATED: 'screen.mutated',
} as const;

export type DomainEventName = (typeof DomainEvent)[keyof typeof DomainEvent];

export interface GradesCompletenessChangedPayload {
  adviserId: number;
  schoolYearId: number;
  term: Term;
}

export interface StudentsImportedPayload {
  adviserId: number;
  schoolYearId: number;
}

export interface AnalysisSavedPayload {
  adviserId: number;
  schoolYearId: number;
  analysisCode: AnalysisCode;
  term?: Term | null;
}

export interface InterviewDonePayload {
  adviserId: number;
  schoolYearId: number;
  interviewId: number;
}

export interface GroupCreatedPayload {
  adviserId: number;
  schoolYearId: number;
  groupId: number;
}

export interface ScreenMutatedPayload {
  adviserId: number;
  schoolYearId: number;
  route: string;
}

export interface DomainEventPayloadMap {
  [DomainEvent.GRADES_COMPLETENESS_CHANGED]: GradesCompletenessChangedPayload;
  [DomainEvent.STUDENTS_IMPORTED]: StudentsImportedPayload;
  [DomainEvent.ANALYSIS_SAVED]: AnalysisSavedPayload;
  [DomainEvent.INTERVIEW_DONE]: InterviewDonePayload;
  [DomainEvent.GROUP_CREATED]: GroupCreatedPayload;
  [DomainEvent.SCREEN_MUTATED]: ScreenMutatedPayload;
}
