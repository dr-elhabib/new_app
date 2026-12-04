import { describe, expect, it } from 'vitest';
import { orientationLevelLabelAr, PRE_ORIENTATION_STATUS_AR } from './labels';

describe('pre-orientation labels', () => {
  it('labels a level with and without its source stream', () => {
    expect(orientationLevelLabelAr('4AM', null)).not.toContain('—');
    expect(orientationLevelLabelAr('1AS', 'ST')).toContain(' — ');
  });

  it('has a label for every student status', () => {
    expect(Object.keys(PRE_ORIENTATION_STATUS_AR)).toHaveLength(6);
  });
});
