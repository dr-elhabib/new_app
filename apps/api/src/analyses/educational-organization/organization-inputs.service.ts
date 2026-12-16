import { Injectable } from '@nestjs/common';
import {
  AnalysisCode,
  buildOrganizationRows,
  type OrganizationInput,
  organizationReadiness,
  organizationSettingsBodySchema,
  type OrganizationStation,
  resolveDefaults,
  type ResolvedRule,
  resolveTermAverage,
  rowKey as makeRowKey,
  type RuleTarget,
  type StoredTermAverage,
  weightedTermAverage,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { DiagnosesService } from '../../casework/diagnoses.service';
import { RulesService } from '../rules.service';
import { OrganizationRepository } from './organization.repository';

type ReadinessCounts = Parameters<typeof organizationReadiness>[0];

@Injectable()
export class OrganizationInputsService {
  constructor(
    private readonly repo: OrganizationRepository,
    private readonly rules: RulesService,
    private readonly diagnoses: DiagnosesService,
  ) {}

  async load(
    scope: OwnerScope,
    station: OrganizationStation,
  ): Promise<{ input: OrganizationInput; counts: ReadinessCounts; resolved: ResolvedRule[] }> {
    const exec = this.repo.executor;
    const rawSchoolType = await this.repo.findSchoolType(exec, scope.adviserId);
    const schoolType: 'MIDDLE' | 'SECONDARY' =
      rawSchoolType === 'SECONDARY' ? 'SECONDARY' : 'MIDDLE';

    const [
      schoolYearStartYear,
      levelsList,
      streamsList,
      specialtiesList,
      offeredSpecialtyCodes,
      classesList,
      curriculumByKey,
      enrollmentRows,
      movements,
      lastYearFlows,
      storedSettings,
      overrides,
      ruleRows,
      subjectNamesAr,
    ] = await Promise.all([
      this.repo.findSchoolYearStartYear(exec, scope.yearId),
      this.repo.listLevels(exec, schoolType),
      this.repo.listStreams(exec),
      this.repo.listSpecialties(exec),
      this.repo.listOfferedSpecialtyCodes(exec, scope),
      this.repo.listClasses(exec, scope),
      this.repo.curriculumByLevelAndStream(exec),
      this.repo.listEnrollmentsWithStudents(exec, scope),
      this.repo.countMovements(exec, scope),
      this.repo.listLastYearFlows(exec, scope),
      this.repo.findSettings(exec, scope),
      this.repo.listOverrides(exec, scope, station),
      this.rules.activeFor(AnalysisCode.EDUCATIONAL_ORGANIZATION, schoolType),
      this.rules.subjectNamesAr(),
    ]);

    const settings =
      storedSettings?.body ?? organizationSettingsBodySchema.parse({ general: {} });

    const rows = buildOrganizationRows({
      schoolType,
      levels: levelsList,
      streams: streamsList,
      specialties: specialtiesList,
      classes: classesList.map((c) => ({
        levelCode: c.levelCode,
        streamCode: c.streamCode,
        specialtyCode: c.specialtyCode,
      })),
      offeredSpecialtyCodes,
      extraRows: settings.extraRows,
    });

    const studentIds = enrollmentRows.map((e) => e.id);
    const [marksRows, storedAveragesRows] = await Promise.all([
      this.repo.listStationMarks(exec, scope, station, studentIds),
      this.repo.listStoredAverages(exec, scope, station, studentIds),
    ]);

    // Group marks and stored averages by studentId and term
    const marksByStudentTerm = new Map<
      number,
      Record<'T1' | 'T2', Record<string, number | null>>
    >();
    for (const m of marksRows) {
      const term = m.term as 'T1' | 'T2';
      if (term !== 'T1' && term !== 'T2') continue;
      const entry = marksByStudentTerm.get(m.studentId) ?? { T1: {}, T2: {} };
      entry[term][m.subjectCode] = m.isAbsent || m.mark === null ? null : Number(m.mark);
      marksByStudentTerm.set(m.studentId, entry);
    }

    const storedByStudentTerm = new Map<
      number,
      Partial<Record<'T1' | 'T2', StoredTermAverage>>
    >();
    for (const a of storedAveragesRows) {
      const entry = storedByStudentTerm.get(a.studentId) ?? {};
      entry[a.term] = { value: a.average, source: a.source };
      storedByStudentTerm.set(a.studentId, entry);
    }

    let studentsWithTermGrades = 0;
    let studentsWithoutAverage = 0;

    const studentsInput: OrganizationInput['students'] = enrollmentRows.map((e) => {
      const rowKey = makeRowKey(e.levelCode, e.streamCode, e.specialtyCode);
      const currKey = `${e.levelCode}|${e.streamCode ?? ''}`;
      const curr = curriculumByKey[currKey] ?? [];
      const marks = marksByStudentTerm.get(e.id) ?? { T1: {}, T2: {} };
      const stored = storedByStudentTerm.get(e.id) ?? {};

      const avgT1 = resolveTermAverage(
        stored.T1 ?? null,
        weightedTermAverage(curr, marks.T1),
      ).value;

      let average: number | null = avgT1;
      const subjects: Record<string, number | null> = {};

      if (station === 'T1') {
        for (const [sub, val] of Object.entries(marks.T1)) {
          subjects[sub] = val;
        }
      } else {
        const avgT2 = resolveTermAverage(
          stored.T2 ?? null,
          weightedTermAverage(curr, marks.T2),
        ).value;
        if (avgT1 !== null && avgT2 !== null) {
          average = Number(((avgT1 + avgT2) / 2).toFixed(2));
        } else {
          average = avgT1 ?? avgT2;
        }
        const allSubs = new Set([...Object.keys(marks.T1), ...Object.keys(marks.T2)]);
        for (const sub of allSubs) {
          const v1 = marks.T1[sub] ?? null;
          const v2 = marks.T2[sub] ?? null;
          subjects[sub] = v1 !== null && v2 !== null ? (v1 + v2) / 2 : (v1 ?? v2);
        }
      }

      if (e.status === 'ACTIVE') {
        if (average !== null) studentsWithTermGrades++;
        else studentsWithoutAverage++;
      }

      return {
        id: e.id,
        nameAr: e.nameAr,
        classId: e.classId,
        classCode: e.classCode,
        rowKey,
        birthDate: e.birthDate,
        repeatCount: e.repeatCount,
        status: e.status,
        average,
        subjects,
      };
    });

    const snapshots = await this.diagnoses.snapshotsByIds(
      ruleRows.map((r) => r.diagnosisId),
    );
    const resolved: ResolvedRule[] = ruleRows.map((r) => ({
      id: r.id,
      target: r.target as RuleTarget,
      combine: r.combine as 'AND' | 'OR',
      conditions: r.conditions,
      proposeGroup: r.proposeGroup,
      levelCodes: r.levelCodes ?? [],
      streamCodes: r.streamCodes ?? [],
      diagnosis: snapshots.get(r.diagnosisId)!,
    }));

    const input: OrganizationInput = {
      station,
      schoolType,
      schoolYearStartYear,
      rows,
      classes: classesList.map((c) => ({
        id: c.id,
        code: c.code,
        rowKey: makeRowKey(c.levelCode, c.streamCode, c.specialtyCode),
      })),
      students: studentsInput,
      movements,
      lastYearFlows,
      settings,
      overrides,
      rules: resolved,
      subjectNamesAr,
    };

    const defaults = resolveDefaults(input);
    const openRows = rows.filter((r) => defaults.rows[r.key]?.open);
    const rowsMissingRules = openRows.filter(
      (r) => defaults.rows[r.key]?.maxAge === null,
    ).length;

    let sourcesNot100 = 0;
    let flowsToClosedRow = 0;
    const openRowKeySet = new Set(openRows.map((r) => r.key));

    for (const [sourceKey, targets] of Object.entries(defaults.flows)) {
      if (!openRowKeySet.has(sourceKey)) continue;
      const sum = targets.reduce((acc, t) => acc + (t.ratePct ?? 0), 0);
      if (Math.abs(sum - 100) > 0.05) {
        sourcesNot100++;
      }
      for (const t of targets) {
        if ((t.ratePct ?? 0) > 0 && !openRowKeySet.has(t.to)) {
          flowsToClosedRow++;
        }
      }
    }
    // Also check any stored flows pointing to missing/closed rows not in defaults.flows
    for (const [sourceKey, targetMap] of Object.entries(settings.flows)) {
      if (!openRowKeySet.has(sourceKey)) continue;
      const defaultTargets = new Set((defaults.flows[sourceKey] ?? []).map((t) => t.to));
      for (const [toKey, rate] of Object.entries(targetMap)) {
        if (rate > 0 && !defaultTargets.has(toKey) && !openRowKeySet.has(toKey)) {
          flowsToClosedRow++;
        }
      }
    }

    const counts: ReadinessCounts = {
      enrollments: enrollmentRows.filter((e) => e.status === 'ACTIVE').length,
      studentsWithTermGrades,
      studentsWithoutAverage,
      rowsMissingRules,
      sourcesNot100,
      flowsToClosedRow,
      entryLevelHasFeeders: settings.feeders.length > 0,
      rules: resolved.length,
      readOnly: scope.readOnly,
    };

    return { input, counts, resolved };
  }
}
