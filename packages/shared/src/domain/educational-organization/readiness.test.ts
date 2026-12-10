import { describe, expect, it } from 'vitest';
import { organizationReadiness } from './readiness';

describe('organizationReadiness', () => {
  const clean = {
    enrollments: 200,
    studentsWithTermGrades: 200,
    studentsWithoutAverage: 0,
    rowsMissingRules: 0,
    sourcesNot100: 0,
    flowsToClosedRow: 0,
    entryLevelHasFeeders: true,
    rules: 8,
    readOnly: false,
  };

  it('returns empty array when everything is ready', () => {
    expect(organizationReadiness(clean)).toEqual([]);
  });

  it('carries level and count for each readiness code', () => {
    const items = organizationReadiness({
      enrollments: 0,
      studentsWithTermGrades: 0,
      studentsWithoutAverage: 5,
      rowsMissingRules: 3,
      sourcesNot100: 2,
      flowsToClosedRow: 1,
      entryLevelHasFeeders: false,
      rules: 0,
      readOnly: false,
    });

    const byCode = new Map(items.map((i) => [i.code, i]));
    expect(byCode.get('NO_ENROLLMENTS')).toEqual({
      code: 'NO_ENROLLMENTS',
      level: 'BLOCKING',
      fixHref: '/classes',
    });
    expect(byCode.get('NO_TERM_GRADES')).toEqual({
      code: 'NO_TERM_GRADES',
      level: 'BLOCKING',
      fixHref: '/grades',
    });
    expect(byCode.get('RULES_INCOMPLETE')).toEqual({
      code: 'RULES_INCOMPLETE',
      level: 'BLOCKING',
      count: 3,
      fixHref: '?settings=rules',
    });
    expect(byCode.get('FLOWS_NOT_100')).toEqual({
      code: 'FLOWS_NOT_100',
      level: 'BLOCKING',
      count: 2,
      fixHref: '?settings=flows',
    });
    expect(byCode.get('FLOW_TO_CLOSED_ROW')).toEqual({
      code: 'FLOW_TO_CLOSED_ROW',
      level: 'BLOCKING',
      count: 1,
      fixHref: '?settings=flows',
    });
    expect(byCode.get('STUDENTS_WITHOUT_AVERAGE')).toEqual({
      code: 'STUDENTS_WITHOUT_AVERAGE',
      level: 'WARNING',
      count: 5,
      fixHref: '/grades',
    });
    expect(byCode.get('NO_FEEDERS')).toEqual({
      code: 'NO_FEEDERS',
      level: 'WARNING',
      fixHref: '?settings=feeders',
    });
    expect(byCode.get('NO_RULES')).toEqual({
      code: 'NO_RULES',
      level: 'WARNING',
      fixHref: '/admin/diagnoses',
    });
  });

  it('a fresh secondary year with only defaults: RULES_INCOMPLETE and NO_FEEDERS, nothing else', () => {
    const items = organizationReadiness({
      ...clean,
      rowsMissingRules: 14,
      entryLevelHasFeeders: false,
    });
    expect(items.map((i) => i.code)).toEqual(['RULES_INCOMPLETE', 'NO_FEEDERS']);
  });

  it('a stored rate to a missing or closed row -> FLOW_TO_CLOSED_ROW', () => {
    const items = organizationReadiness({
      ...clean,
      flowsToClosedRow: 1,
    });
    expect(items).toEqual([
      {
        code: 'FLOW_TO_CLOSED_ROW',
        level: 'BLOCKING',
        count: 1,
        fixHref: '?settings=flows',
      },
    ]);
  });

  it('readOnly -> only PAST_YEAR_HISTORY_ONLY', () => {
    const items = organizationReadiness({
      ...clean,
      enrollments: 0,
      readOnly: true,
    });
    expect(items).toEqual([{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }]);
  });
});
