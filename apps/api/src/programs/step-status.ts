import { parseStepTarget, type StepCheck, type Term } from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import type { LockService } from '../grades/lock.service';

export interface StepStatusDeps {
  lock: LockService;
}

type CheckFn = (scope: OwnerScope, params: { term?: Term }, deps: StepStatusDeps) => Promise<boolean>;

/**
 * What each CHECK target means. A plain map, not a registry: add a line when a
 * new check joins `StepCheck` in @oriachad/shared.
 */
const CHECKS: Record<StepCheck, CheckFn> = {
  /** Every class has every subject's marks for the term (T1 when no term is given). */
  'grades.complete': async (scope, { term }, { lock }) => {
    const { classes } = await lock.getCompleteness(scope, term ?? 'T1');
    return classes.length > 0 && classes.every((c) => c.percent === 100);
  },
};

/** True when a CHECK step's condition holds; false for an unknown or malformed target. */
export async function checkPasses(
  scope: OwnerScope,
  target: string | null,
  deps: StepStatusDeps,
): Promise<boolean> {
  const parsed = parseStepTarget('CHECK', target);
  if (!parsed || parsed.kind !== 'CHECK') return false;
  return CHECKS[parsed.check](scope, { term: parsed.term }, deps);
}
