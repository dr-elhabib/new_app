import { apportion } from './apportion';
import { allowedTargets } from './transitions';
import type {
  EffectiveRowSettings,
  OrganizationDefaults,
  OrganizationInput,
  RowKey,
  ValueSource,
} from './types';

export function resolveDefaults(
  input: Pick<
    OrganizationInput,
    'rows' | 'classes' | 'students' | 'movements' | 'lastYearFlows' | 'settings'
  >,
): OrganizationDefaults {
  const classCountByRow = new Map<RowKey, number>();
  for (const cls of input.classes) {
    classCountByRow.set(cls.rowKey, (classCountByRow.get(cls.rowKey) ?? 0) + 1);
  }

  const studentCountByRow = new Map<RowKey, number>();
  for (const st of input.students) {
    if (st.status === 'ACTIVE') {
      studentCountByRow.set(st.rowKey, (studentCountByRow.get(st.rowKey) ?? 0) + 1);
    }
  }

  const rows: Record<RowKey, EffectiveRowSettings> = {};
  for (const row of input.rows) {
    const typed = input.settings.rows[row.key];
    const currentGroups = classCountByRow.get(row.key) ?? 0;
    const currentStudents = studentCountByRow.get(row.key) ?? 0;
    const mov = input.movements[row.key] ?? { arrivals: 0, transfersOut: 0 };

    const admissionAverage = typed?.admissionAverage ?? 10;
    const maxRepeats = typed?.maxRepeats ?? 1;
    const maxPerGroup = typed?.maxPerGroup ?? input.settings.general.defaultMaxPerGroup;
    const approvedGroups = typed?.approvedGroups ?? currentGroups;
    const expectedIncoming = typed?.expectedIncoming ?? mov.arrivals;
    const expectedOutgoing = typed?.expectedOutgoing ?? mov.transfersOut;

    rows[row.key] = {
      open: typed?.open ?? true,
      admissionAverage,
      maxAge: typed?.maxAge ?? null,
      maxRepeats,
      expectedExamPassRate: typed?.expectedExamPassRate ?? null,
      maxPerGroup,
      approvedGroups,
      currentGroups,
      currentStudents,
      expectedIncoming,
      expectedOutgoing,
      sources: {
        admissionAverage:
          typed?.admissionAverage !== null && typed?.admissionAverage !== undefined
            ? 'MANUAL'
            : 'DEFAULT_GENERAL',
        maxRepeats:
          typed?.maxRepeats !== null && typed?.maxRepeats !== undefined
            ? 'MANUAL'
            : 'DEFAULT_GENERAL',
        maxPerGroup:
          typed?.maxPerGroup !== null && typed?.maxPerGroup !== undefined
            ? 'MANUAL'
            : 'DEFAULT_GENERAL',
        approvedGroups:
          typed?.approvedGroups !== null && typed?.approvedGroups !== undefined
            ? 'MANUAL'
            : 'DEFAULT_CLASSES',
        expectedIncoming:
          typed?.expectedIncoming !== null && typed?.expectedIncoming !== undefined
            ? 'MANUAL'
            : 'DEFAULT_ENROLLMENTS',
        expectedOutgoing:
          typed?.expectedOutgoing !== null && typed?.expectedOutgoing !== undefined
            ? 'MANUAL'
            : 'DEFAULT_ENROLLMENTS',
      },
    };
  }

  const flows: OrganizationDefaults['flows'] = {};
  for (const row of input.rows) {
    const targets = allowedTargets(row.key, input.rows);
    if (targets.length === 0) continue;

    const typedSource = input.settings.flows[row.key];
    const hasTyped = typedSource !== undefined && Object.keys(typedSource).length > 0;

    if (hasTyped) {
      flows[row.key] = targets.map((to) => {
        const val = typedSource[to];
        return {
          to,
          ratePct: val !== undefined ? val : 0,
          source: (val !== undefined ? 'MANUAL' : 'NONE') as ValueSource,
          historyCount: 0,
          historyTotal: 0,
        };
      });
      continue;
    }

    const historyCounts = targets.map((to) =>
      input.lastYearFlows
        .filter((f) => f.from === row.key && f.to === to)
        .reduce((acc, f) => acc + f.count, 0),
    );
    const historyTotal = historyCounts.reduce((acc, c) => acc + c, 0);

    if (historyTotal > 0) {
      const tenths = apportion(1000, historyCounts);
      flows[row.key] = targets.map((to, i) => ({
        to,
        ratePct: tenths[i]! / 10,
        source: 'DEFAULT_LAST_YEAR_FLOW',
        historyCount: historyCounts[i]!,
        historyTotal,
      }));
      continue;
    }

    if (row.levelCode === '2AS' && targets.length === 1) {
      flows[row.key] = [
        {
          to: targets[0]!,
          ratePct: 100,
          source: 'DEFAULT_GENERAL',
          historyCount: 0,
          historyTotal: 0,
        },
      ];
      continue;
    }

    flows[row.key] = targets.map((to) => ({
      to,
      ratePct: null,
      source: 'NONE',
      historyCount: 0,
      historyTotal: 0,
    }));
  }

  return { rows, flows };
}
