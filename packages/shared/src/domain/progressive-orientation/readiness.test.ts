import { describe, expect, it } from 'vitest';
import { progressiveReadiness } from './readiness';

describe('progressiveReadiness', () => {
  it('blocks when there are no orientation students or no grades or no profiles', () => {
    const items = progressiveReadiness({
      station: 'T1T2',
      studentsCount: 0,
      hasGrades: false,
      hasProfiles: false,
      hasDesires: false,
      rulesCount: 0,
      arrivals: [],
      departures: [],
    });
    expect(items.find((i) => i.code === 'NO_STUDENTS')?.level).toBe('BLOCKING');
    expect(items.find((i) => i.code === 'NO_GRADES')?.level).toBe('BLOCKING');
    expect(items.find((i) => i.code === 'NO_PROFILES')?.level).toBe('BLOCKING');
    expect(items.find((i) => i.code === 'NO_DESIRES')?.level).toBe('WARNING');
    expect(items.find((i) => i.code === 'NO_RULES')?.level).toBe('WARNING');
  });

  it('T1 never reports ARRIVALS or DEPARTURES items', () => {
    const items = progressiveReadiness({
      station: 'T1',
      studentsCount: 10,
      hasGrades: true,
      hasProfiles: true,
      hasDesires: true,
      rulesCount: 8,
      arrivals: ['أحمد'],
      departures: ['كريم'],
    });
    expect(items.some((i) => i.code === 'ARRIVALS' || i.code === 'DEPARTURES')).toBe(false);
  });

  it('T1T2 warns when arrivals or departures exist', () => {
    const items = progressiveReadiness({
      station: 'T1T2',
      studentsCount: 10,
      hasGrades: true,
      hasProfiles: true,
      hasDesires: true,
      rulesCount: 8,
      arrivals: ['أحمد'],
      departures: ['كريم'],
    });
    expect(items.find((i) => i.code === 'ARRIVALS')?.level).toBe('WARNING');
    expect(items.find((i) => i.code === 'DEPARTURES')?.level).toBe('WARNING');
  });
});
