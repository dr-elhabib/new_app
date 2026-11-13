import { describe, expect, it } from 'vitest';
import { checkStepDependencies, nextAvailableSteps } from './cards';

describe('cards domain', () => {
  describe('checkStepDependencies', () => {
    it('cycle 1→2→3→1 is STEP_CYCLE', () => {
      const steps = [
        { position: 1, dependsOnPositions: [2] },
        { position: 2, dependsOnPositions: [3] },
        { position: 3, dependsOnPositions: [1] },
      ];
      const res = checkStepDependencies(steps);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe('STEP_CYCLE');
      }
    });

    it('dependency on missing position', () => {
      const steps = [
        { position: 1, dependsOnPositions: [99] },
      ];
      const res = checkStepDependencies(steps);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe('STEP_UNKNOWN_DEPENDENCY');
        expect(res.position).toBe(1);
      }
    });

    it('valid acyclic dependencies pass', () => {
      const steps = [
        { position: 1, dependsOnPositions: [] },
        { position: 2, dependsOnPositions: [1] },
        { position: 3, dependsOnPositions: [1, 2] },
      ];
      const res = checkStepDependencies(steps);
      expect(res.ok).toBe(true);
    });
  });

  describe('nextAvailableSteps', () => {
    it('nextAvailableSteps after 1 done returns steps whose deps are done', () => {
      const steps = [
        { position: 1, dependsOnPositions: [] },
        { position: 2, dependsOnPositions: [1] },
        { position: 3, dependsOnPositions: [1, 2] },
        { position: 4, dependsOnPositions: [9] }, // blocked on missing/undone
      ];

      // Initially, only step 1 has all dependencies met
      expect(nextAvailableSteps(steps, new Set())).toEqual([1]);

      // When step 1 is done, step 2 is available (step 3 needs 2, step 4 needs 9)
      expect(nextAvailableSteps(steps, new Set([1]))).toEqual([2]);

      // When 1 and 2 are done, step 3 is available
      expect(nextAvailableSteps(steps, new Set([1, 2]))).toEqual([3]);
    });
  });
});
