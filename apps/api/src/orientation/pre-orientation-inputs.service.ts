import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  calculatePreOrientation,
  completeness,
  computePreOrientationReadiness,
  formatRule,
  type OrientationStation,
  type PreOrientationInput,
  type PreOrientationReadinessItem,
  type PreOrientationSettingsBody,
  type PreOrientationSettingsScope,
  preOrientationSettingsBodySchema,
  type PreOrientationStudent,
  type PreOrientationWorkspaceResponse,
  type ResolvedRule,
  type RuleTarget,
  ruleLabelOptions,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { RulesService } from '../analyses/rules.service';
import { DiagnosesService } from '../casework/diagnoses.service';
import type { Executor } from '../db/client';
import {
  type OrientationOptionRow,
  type OrientationStudentRow,
  PreOrientationRepository,
} from './pre-orientation.repository';

const ANALYSIS = AnalysisCode.STREAM_FIT;
type SchoolTerm = 'T1' | 'T2';
const STATION_TERMS: Record<OrientationStation, SchoolTerm[]> = { T1: ['T1'], T1T2: ['T1', 'T2'] };

export type WorkspaceRule = PreOrientationWorkspaceResponse['rules'][number];

/** The live data of one station: what generate freezes, and what readiness reports on. */
export interface LiveStationInputs {
  input: PreOrientationInput;
  readiness: PreOrientationReadinessItem[];
  rules: WorkspaceRule[];
  settingsScope: PreOrientationSettingsScope;
  changedAt: Date | null;
}

const key = (levelCode: string, sourceStreamCode: string | null) => `${levelCode}|${sourceStreamCode ?? ''}`;

function parseSettings(body: Record<string, unknown> | undefined): PreOrientationSettingsBody {
  const parsed = preOrientationSettingsBodySchema.safeParse(body ?? {});
  return parsed.success ? parsed.data : preOrientationSettingsBodySchema.parse({});
}

/** Loads one adviser-year into the pure engine's input, in a few batched, owner-scoped queries. */
@Injectable()
export class PreOrientationInputsService {
  constructor(
    private readonly repo: PreOrientationRepository,
    private readonly rules: RulesService,
    private readonly diagnoses: DiagnosesService,
  ) {}

  async load(executor: Executor, scope: OwnerScope, station: OrientationStation): Promise<LiveStationInputs> {
    const [schoolType, startYear, studentRows, optionRows, profiles, settingsRow, curriculum, names] = await Promise.all([
      this.repo.findSchoolType(executor, scope.adviserId),
      this.repo.findSchoolYearStartYear(executor, scope.yearId),
      this.repo.listOrientationStudents(executor, scope),
      this.repo.listOptions(executor),
      this.repo.listProfiles(executor),
      this.repo.findSettings(executor, scope),
      this.repo.curriculumByLevelAndStream(executor),
      this.rules.subjectNamesAr(),
    ]);
    const ids = studentRows.map((s) => s.id);
    const [marks, averages, wishes, offered, ruleRows, changedAt] = await Promise.all([
      this.repo.listMarks(executor, scope, ids, station),
      this.repo.listTermAverages(executor, scope, ids, station),
      this.repo.listDesires(executor, scope, ids),
      this.repo.listOfferedSpecialtyIds(executor, scope.adviserId),
      this.rules.activeFor(ANALYSIS, schoolType),
      this.repo.inputsChangedAt(executor, scope, station),
    ]);

    const settings = parseSettings(settingsRow?.body);
    const students = this.buildStudents(studentRows, marks, averages, wishes);
    const resolved = await this.resolveRules(ruleRows);
    const input: PreOrientationInput = {
      station,
      schoolYearStartYear: startYear ?? new Date().getFullYear(),
      subjectNamesAr: names,
      curriculum,
      options: optionRows.map((o) => ({
        id: o.id,
        levelCode: o.levelCode,
        sourceStreamCode: o.sourceStreamCode,
        type: o.type,
        nameAr: o.nameAr,
        orderIndex: o.orderIndex,
      })),
      profiles,
      settings,
      students,
      overrides: [],
      rules: resolved,
    };

    const relevant = this.relevantStreamOptions(input, optionRows, offered);
    const readiness = this.readiness(input, optionRows, relevant, station);
    const settingsScope = this.settingsScope(input, relevant);
    const rules: WorkspaceRule[] = ruleRows.map((r) => ({
      id: r.id,
      target: r.target as RuleTarget,
      textAr: formatRule(r, names, ruleLabelOptions(ANALYSIS)),
      diagnosisId: r.diagnosisId,
      proposeGroup: r.proposeGroup,
    }));
    return { input, readiness, rules, settingsScope, changedAt };
  }

  private buildStudents(
    rows: OrientationStudentRow[],
    marks: Array<{ studentId: number; term: string; subjectCode: string; mark: string | null; isAbsent: boolean }>,
    averages: Awaited<ReturnType<PreOrientationRepository['listTermAverages']>>,
    wishes: Array<{ studentId: number; rank: number; optionId: number }>,
  ): PreOrientationStudent[] {
    const isTerm = (t: string): t is SchoolTerm => t === 'T1' || t === 'T2';
    const marksBy = new Map<number, PreOrientationStudent['marks']>();
    for (const m of marks) {
      if (!isTerm(m.term)) continue;
      const byTerm = marksBy.get(m.studentId) ?? {};
      (byTerm[m.term] ??= {})[m.subjectCode] = m.isAbsent || m.mark === null ? null : Number(m.mark);
      marksBy.set(m.studentId, byTerm);
    }
    const averagesBy = new Map<number, PreOrientationStudent['storedAverages']>();
    for (const a of averages) {
      if (!isTerm(a.term)) continue;
      const byTerm = averagesBy.get(a.studentId) ?? {};
      byTerm[a.term] = { value: a.value, source: a.source };
      averagesBy.set(a.studentId, byTerm);
    }
    const wishesBy = new Map<number, PreOrientationStudent['wishes']>();
    for (const w of wishes) {
      const list = wishesBy.get(w.studentId) ?? [];
      list.push({ rank: w.rank, optionId: w.optionId });
      wishesBy.set(w.studentId, list);
    }
    return rows.map((s) => ({
      id: s.id,
      nameAr: s.nameAr,
      classId: s.classId,
      classCode: s.classCode,
      levelCode: s.levelCode,
      sourceStreamCode: s.sourceStreamCode,
      birthDate: s.birthDate,
      repeatCount: s.repeatCount,
      marks: marksBy.get(s.id) ?? {},
      storedAverages: averagesBy.get(s.id) ?? {},
      wishes: wishesBy.get(s.id) ?? [],
    }));
  }

  /** Every rule with a copy of its diagnosis; a rule whose diagnosis was archived is left out. */
  private async resolveRules(rows: Awaited<ReturnType<RulesService['activeFor']>>): Promise<ResolvedRule[]> {
    const snapshots = await this.diagnoses.snapshotsByIds(rows.map((r) => r.diagnosisId));
    return rows.flatMap((r) => {
      const diagnosis = snapshots.get(r.diagnosisId);
      if (!diagnosis) return [];
      return [
        {
          id: r.id,
          target: r.target as RuleTarget,
          combine: r.combine,
          conditions: r.conditions,
          proposeGroup: r.proposeGroup,
          diagnosis,
          levelCodes: r.levelCodes,
          streamCodes: r.streamCodes ?? [],
        },
      ];
    });
  }

  /** Options an adviser must configure: STREAM options of a present level/stream, minus specialties neither offered nor switched on. */
  private relevantStreamOptions(
    input: PreOrientationInput,
    optionRows: OrientationOptionRow[],
    offered: Set<number>,
  ): OrientationOptionRow[] {
    const presentKeys = new Set(input.students.map((s) => key(s.levelCode, s.sourceStreamCode)));
    const enabled = new Set(input.settings.enabledUnofferedOptionIds);
    return optionRows.filter(
      (o) =>
        o.type === 'STREAM' &&
        presentKeys.has(key(o.levelCode, o.sourceStreamCode)) &&
        (o.levelCode !== '1AS' || o.targetSpecialtyId === null || offered.has(o.targetSpecialtyId) || enabled.has(o.id)),
    );
  }

  private settingsScope(input: PreOrientationInput, relevant: OrientationOptionRow[]): PreOrientationSettingsScope {
    const levels = new Map<string, { key: string; levelCode: string; sourceStreamCode: string | null }>();
    for (const s of input.students) {
      const k = key(s.levelCode, s.sourceStreamCode);
      if (!levels.has(k)) levels.set(k, { key: k, levelCode: s.levelCode, sourceStreamCode: s.sourceStreamCode });
    }
    return {
      levels: [...levels.values()].sort((a, b) => a.key.localeCompare(b.key)),
      streamOptions: relevant.map((o) => ({ id: o.id, nameAr: o.nameAr, levelCode: o.levelCode, sourceStreamCode: o.sourceStreamCode })),
    };
  }

  private readiness(
    input: PreOrientationInput,
    optionRows: OrientationOptionRow[],
    relevant: OrientationOptionRow[],
    station: OrientationStation,
  ): PreOrientationReadinessItem[] {
    const { settings, students } = input;
    const presentKeys = new Set(students.map((s) => key(s.levelCode, s.sourceStreamCode)));
    const profiled = new Set(input.profiles.filter((p) => p.subjects.length > 0).map((p) => p.optionId));
    const missingProfiles = relevant.filter((o) => !profiled.has(o.id));
    const seatsOf = (optionId: number): number | null => {
      const cfg = settings.targetStreams[String(optionId)];
      return cfg ? Math.max(0, cfg.classes * cfg.maxPerClass - cfg.reservedSeats) : null;
    };
    const missingSettingsCount =
      relevant.filter((o) => seatsOf(o.id) === null).length +
      [...presentKeys].filter((k) => settings.levelStreamRules[k] === undefined).length;
    const optionName = new Map(optionRows.map((o) => [o.id, o.nameAr]));
    const wishedStreamIds = new Set(
      students.flatMap((s) => s.wishes.map((w) => w.optionId)).filter((id) => optionRows.some((o) => o.id === id && o.type === 'STREAM')),
    );

    const lastTerm: SchoolTerm = station === 'T1' ? 'T1' : 'T2';
    const hasTermData = (s: PreOrientationStudent, t: SchoolTerm) =>
      Object.keys(s.marks[t] ?? {}).length > 0 || s.storedAverages[t] !== undefined;
    const result = students.length > 0 ? calculatePreOrientation(input) : null;

    return computePreOrientationReadiness({
      totalStudents: students.length,
      studentsWithWishes: students.filter((s) => s.wishes.length > 0).length,
      studentsWithoutWishesNames: students.filter((s) => s.wishes.length === 0).map((s) => `${s.classCode} — ${s.nameAr}`),
      studentsWithStationGrades: students.filter((s) => hasTermData(s, lastTerm)).length,
      incompleteClasses: this.incompleteClasses(input, STATION_TERMS[station]),
      incompleteStudentsCount: result?.statusCounts.INCOMPLETE ?? 0,
      missingProfilesCount: missingProfiles.length,
      missingProfileNames: missingProfiles.map((o) => o.nameAr),
      missingSettingsCount,
      zeroSeatStreams: relevant.filter((o) => seatsOf(o.id) === 0).map((o) => o.nameAr),
      unofferedWishStreams: [...wishedStreamIds]
        .filter((id) => !seatsOf(id))
        .map((id) => optionName.get(id) ?? String(id)),
      rulesCount: input.rules?.length ?? 0,
    });
  }

  /** Classes where a curriculum subject has fewer marks (or absences) than students, in any station term. */
  private incompleteClasses(input: PreOrientationInput, terms: SchoolTerm[]) {
    const classes = new Map<number, { code: string; levelCode: string; sourceStreamCode: string | null; students: PreOrientationStudent[] }>();
    for (const s of input.students) {
      const c = classes.get(s.classId) ?? { code: s.classCode, levelCode: s.levelCode, sourceStreamCode: s.sourceStreamCode, students: [] };
      c.students.push(s);
      classes.set(s.classId, c);
    }
    const missingByClass = new Map<number, Set<string>>();
    for (const term of terms) {
      const expected = [...classes].map(([classId, c]) => ({
        classId,
        subjects: (input.curriculum[key(c.levelCode, c.sourceStreamCode)] ?? []).map((x) => x.code),
        students: c.students.length,
      }));
      const present = [...classes].flatMap(([classId, c]) => {
        const counts = new Map<string, number>();
        for (const s of c.students) {
          for (const code of Object.keys(s.marks[term] ?? {})) counts.set(code, (counts.get(code) ?? 0) + 1);
        }
        return [...counts].map(([subjectCode, count]) => ({ classId, subjectCode, count }));
      });
      for (const row of completeness(expected, present)) {
        if (row.missingSubjects.length === 0) continue;
        const set = missingByClass.get(row.classId) ?? new Set<string>();
        row.missingSubjects.forEach((code) => set.add(code));
        missingByClass.set(row.classId, set);
      }
    }
    return [...missingByClass].map(([classId, codes]) => ({
      classCode: classes.get(classId)?.code ?? String(classId),
      missingSubjectsAr: [...codes].map((code) => input.subjectNamesAr[code] ?? code),
    }));
  }
}
