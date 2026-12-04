import type { PreOrientationStudentStatus } from '../../schemas/pre-orientation';
import type { PlacementOutcome, PreOrientationResult } from './types';

export interface StudentStationChange {
  studentId: number;
  nameAr: string;
  classCode: string;
  f1Status: PreOrientationStudentStatus;
  f2Status: PreOrientationStudentStatus;
  f1ProposedOptionNameAr: string | null;
  f2ProposedOptionNameAr: string | null;
  f1PlacementOutcome: PlacementOutcome;
  f2PlacementOutcome: PlacementOutcome;
  f1PlacedOptionNameAr: string | null;
  f2PlacedOptionNameAr: string | null;
  proposalChanged: boolean;
  placementChanged: boolean;
}

export interface PreOrientationStationDiff {
  totalStudentsCompared: number;
  proposalChangedCount: number;
  placementChangedCount: number;
  changes: StudentStationChange[];
}

export function diffPreOrientationStations(
  f1: PreOrientationResult,
  f2: PreOrientationResult,
): PreOrientationStationDiff {
  const f1ById = new Map(f1.students.map((s) => [s.studentId, s]));
  const changes: StudentStationChange[] = [];
  let totalStudentsCompared = 0;
  let proposalChangedCount = 0;
  let placementChangedCount = 0;

  for (const s2 of f2.students) {
    const s1 = f1ById.get(s2.studentId);
    if (!s1) continue;
    totalStudentsCompared += 1;

    const proposalChanged =
      s1.proposedOptionId !== s2.proposedOptionId || s1.status !== s2.status;
    const placementChanged =
      s1.placedOptionId !== s2.placedOptionId || s1.placementOutcome !== s2.placementOutcome;

    if (proposalChanged) proposalChangedCount += 1;
    if (placementChanged) placementChangedCount += 1;

    if (proposalChanged || placementChanged) {
      changes.push({
        studentId: s2.studentId,
        nameAr: s2.nameAr,
        classCode: s2.classCode,
        f1Status: s1.status,
        f2Status: s2.status,
        f1ProposedOptionNameAr: s1.proposedOptionNameAr,
        f2ProposedOptionNameAr: s2.proposedOptionNameAr,
        f1PlacementOutcome: s1.placementOutcome,
        f2PlacementOutcome: s2.placementOutcome,
        f1PlacedOptionNameAr: s1.placedOptionNameAr,
        f2PlacedOptionNameAr: s2.placedOptionNameAr,
        proposalChanged,
        placementChanged,
      });
    }
  }

  return {
    totalStudentsCompared,
    proposalChangedCount,
    placementChangedCount,
    changes,
  };
}
