import type { OrientationOverridePhase } from '../../schemas/pre-orientation';
import { groupFindingsByDiagnosis } from '../findings';
import { classifyStudentStage0, levelStreamKey } from './classify';
import { distributeStage2, type StudentStage1State } from './distribute';
import {
  ageReferenceDateForSchoolYear,
  computeAgeAtReferenceDate,
  stationGeneralAverage,
  stationSubjectMarks,
} from './profiles';
import { proposeStudentStage1 } from './propose';
import { evaluatePreOrientationRules } from './rules';
import type {
  PreOrientationInput,
  PreOrientationOverride,
  PreOrientationResult,
  PreOrientationStatusCounts,
  StudentOrientationRow,
} from './types';

export { ageReferenceDateForSchoolYear, computeAgeAtReferenceDate } from './profiles';
export { diffPreOrientationStations, type PreOrientationStationDiff, type StudentStationChange } from './diff';
export {
  computePreOrientationReadiness,
  PRE_ORIENTATION_READINESS_AR,
  type PreOrientationReadinessCode,
  type PreOrientationReadinessInput,
  type PreOrientationReadinessItem,
} from './readiness';

export function calculatePreOrientation(input: PreOrientationInput): PreOrientationResult {
  const referenceDate = ageReferenceDateForSchoolYear(input.schoolYearStartYear);
  const optionsById = new Map(input.options.map((o) => [o.id, o]));
  const profilesByOptionId = new Map(input.profiles.map((p) => [p.optionId, p]));

  const overridesByStudent = new Map<
    number,
    Partial<Record<OrientationOverridePhase, PreOrientationOverride>>
  >();
  for (const ov of input.overrides) {
    const entry = overridesByStudent.get(ov.studentId) ?? {};
    entry[ov.phase] = ov;
    overridesByStudent.set(ov.studentId, entry);
  }

  const marksByStudentId = new Map<number, Readonly<Record<string, number | null>>>();
  const stage1States: StudentStage1State[] = [];

  for (const student of input.students) {
    const curriculum = input.curriculum[levelStreamKey(student.levelCode, student.sourceStreamCode)] ?? [];
    const marks = stationSubjectMarks(student, input.station);
    marksByStudentId.set(student.id, marks);

    const generalAverage = stationGeneralAverage(student, input.station, curriculum);
    const ageAtReference = computeAgeAtReferenceDate(student.birthDate, referenceDate);
    const ovMap = overridesByStudent.get(student.id) ?? {};

    const stage0 = classifyStudentStage0({
      student,
      generalAverage,
      ageAtReference,
      settings: input.settings,
      optionsById,
      statusOverride: ovMap.STATUS,
    });

    const proposal = proposeStudentStage1({
      student,
      initialStatus: stage0.status,
      initialMissingInfo: stage0.missingInfo,
      marks,
      subjectNamesAr: input.subjectNamesAr,
      settings: input.settings,
      optionsById,
      profilesByOptionId,
      proposalOverride: ovMap.PROPOSAL,
    });

    stage1States.push({
      student,
      ageAtReference,
      generalAverage,
      marks,
      statusOverridden: stage0.statusOverridden,
      proposal,
      placementOverride: ovMap.PLACEMENT,
      proposalOverride: ovMap.PROPOSAL,
      invalidStatusOverride: stage0.invalidStatusOverride,
    });
  }

  const distribution = distributeStage2({
    states: stage1States,
    options: input.options,
    optionsById,
    profilesByOptionId,
    settings: input.settings,
  });

  const rows: StudentOrientationRow[] = stage1States
    .map((st) => {
      const dist = distribution.outcomesByStudentId.get(st.student.id)!;
      const invalidOverrides: StudentOrientationRow['invalidOverrides'] = [];
      if (st.invalidStatusOverride) {
        invalidOverrides.push({ phase: 'STATUS', reason: 'لا ينطبق تعديل الحالة على هذه الوضعية' });
      }
      if (st.proposal.invalidProposalOverride) {
        invalidOverrides.push({ phase: 'PROPOSAL', reason: 'الشعبة أو التخصص غير مسموح به لهذا المستوى' });
      }
      if (dist.invalidPlacementOverride) {
        invalidOverrides.push({ phase: 'PLACEMENT', reason: 'الشعبة أو التخصص غير مسموح به لهذا المستوى' });
      }

      return {
        studentId: st.student.id,
        nameAr: st.student.nameAr,
        classId: st.student.classId,
        classCode: st.student.classCode,
        levelCode: st.student.levelCode,
        sourceStreamCode: st.student.sourceStreamCode,
        ageAtReference: st.ageAtReference,
        repeatCount: st.student.repeatCount,
        generalAverage: st.generalAverage,
        status: st.proposal.status,
        statusOverridden: st.statusOverridden,
        missingInfo: st.proposal.missingInfo,
        wishEvaluations: st.proposal.wishEvaluations,
        profileAverages: st.proposal.profileAverages,
        profileRanks: st.proposal.profileRanks,
        proposedOptionId: st.proposal.proposedOptionId,
        proposedOptionNameAr: st.proposal.proposedOptionNameAr,
        proposedByOverride: st.proposal.proposedByOverride,
        outsideWishes: dist.outsideWishes,
        proposalWhyAr: st.proposal.proposalWhyAr,
        placementOutcome: dist.placementOutcome,
        placedOptionId: dist.placedOptionId,
        placedOptionNameAr: dist.placedOptionNameAr,
        placedRound: dist.placedRound,
        grantedWishRank: dist.grantedWishRank,
        placedByOverride: dist.placedByOverride,
        distributionWhyAr: dist.distributionWhyAr,
        invalidOverrides,
      };
    })
    .sort((a, b) => a.studentId - b.studentId);

  const statusCounts: PreOrientationStatusCounts = {
    NO_WISHES: 0,
    INCOMPLETE: 0,
    EXPECTED_REPEAT: 0,
    EXPECTED_LEAVE: 0,
    NO_STREAM_WISH: 0,
    CANDIDATE: 0,
    total: rows.length,
    placed: 0,
    waiting: 0,
  };
  for (const r of rows) {
    statusCounts[r.status] += 1;
    if (r.placementOutcome === 'PLACED') statusCounts.placed += 1;
    if (r.placementOutcome === 'WAITING') statusCounts.waiting += 1;
  }

  const ruleEval = evaluatePreOrientationRules({
    rows,
    marksByStudentId,
    subjectNamesAr: input.subjectNamesAr,
    rules: input.rules ?? [],
  });

  return {
    station: input.station,
    referenceDate,
    students: rows,
    streams: distribution.streams,
    statusCounts,
    findings: ruleEval.findings,
    byDiagnosis: groupFindingsByDiagnosis(ruleEval.findings),
    proposedGroups: ruleEval.proposedGroups,
    warnings: distribution.warnings,
  };
}
