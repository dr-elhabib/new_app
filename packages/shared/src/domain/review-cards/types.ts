import type { AvailabilitySlot, ReviewTaskType } from '../../schemas/review-cards';

export interface AllocationSubjectInput {
  subjectCode: string;
  coefficient: number;
  mark: number | null;
  isAbsent: boolean;
}

export interface AllocationSettingsInput {
  primaryMinMinutes: number;
  secondary1MinMinutes: number;
  secondary2MinMinutes: number;
  primaryCoeffThreshold: number;
  secondary1CoeffThreshold: number;
  excludedSubjectCodes: string[];
}

export interface AllocationInput {
  subjects: AllocationSubjectInput[];
  totalWeeklyMinutes: number;
  settings: AllocationSettingsInput;
}

export interface AllocatedSubject {
  subjectCode: string;
  coefficient: number;
  referenceMark: number;
  weaknessScore: number;
  weight: number;
  percentage: number;
  unitMinutes: number;
  allocatedMinutes: number;
  insufficientTime: boolean;
}

export type AllocationResult =
  | { ok: true; subjects: AllocatedSubject[] }
  | { ok: false; reason: 'NO_ELIGIBLE_SUBJECTS' | 'INVALID_TOTAL_MINUTES' };

export interface ScheduleAllocationInput {
  subjectCode: string;
  coefficient: number;
  weaknessScore: number;
  allocatedMinutes: number;
}

export interface ScheduleInput {
  allocations: ScheduleAllocationInput[];
  availabilitySlots: AvailabilitySlot[];
  unitMinutesBySubject: Record<string, number>;
}

export interface ScheduledSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectCode: string;
  durationMinutes: number;
  taskType: ReviewTaskType;
}

export interface SubjectImpactInput {
  subjectCode: string;
  allocatedMinutes: number;
  referenceMark: number | null;
  targetMark: number | null;
}

export interface ImpactInput {
  referenceAverage: number | null;
  targetAverage: number | null;
  subjects: SubjectImpactInput[];
}

export interface SubjectImpactOutput extends SubjectImpactInput {
  markDelta: number | null;
}

export interface StudentImpactResult {
  referenceAverage: number | null;
  targetAverage: number | null;
  averageDelta: number | null;
  improved: boolean | null;
  subjects: SubjectImpactOutput[];
}
