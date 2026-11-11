import { describe, expect, it } from 'vitest';
import { LEVELS_BY_SCHOOL_TYPE, SchoolType } from './enums';

describe('LEVELS_BY_SCHOOL_TYPE', () => {
  it('gives primary advisers the five primary levels', () => {
    expect(LEVELS_BY_SCHOOL_TYPE[SchoolType.PRIMARY]).toEqual(['1AP', '2AP', '3AP', '4AP', '5AP']);
  });
});
