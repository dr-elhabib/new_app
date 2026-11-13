export interface CardStepDependency {
  position: number;
  dependsOnPositions: number[];
}

export type DependencyCheckResult =
  | { ok: true }
  | { ok: false; code: 'STEP_CYCLE' | 'STEP_UNKNOWN_DEPENDENCY'; position: number };

export function checkStepDependencies(steps: CardStepDependency[]): DependencyCheckResult {
  const validPositions = new Set(steps.map((s) => s.position));

  for (const s of steps) {
    for (const dep of s.dependsOnPositions) {
      if (!validPositions.has(dep)) {
        return { ok: false, code: 'STEP_UNKNOWN_DEPENDENCY', position: s.position };
      }
    }
  }

  const adj = new Map<number, number[]>();
  for (const s of steps) {
    adj.set(s.position, s.dependsOnPositions);
  }

  const state = new Map<number, 0 | 1 | 2>();
  for (const s of steps) {
    state.set(s.position, 0);
  }

  let cyclePosition: number | null = null;

  function dfs(u: number): boolean {
    state.set(u, 1);
    for (const v of adj.get(u) ?? []) {
      if (state.get(v) === 1) {
        cyclePosition = u;
        return true;
      }
      if (state.get(v) === 0) {
        if (dfs(v)) return true;
      }
    }
    state.set(u, 2);
    return false;
  }

  for (const s of steps) {
    if (state.get(s.position) === 0) {
      if (dfs(s.position)) {
        return { ok: false, code: 'STEP_CYCLE', position: cyclePosition ?? s.position };
      }
    }
  }

  return { ok: true };
}

export function nextAvailableSteps(steps: CardStepDependency[], done: Set<number>): number[] {
  return steps
    .filter((s) => !done.has(s.position) && s.dependsOnPositions.every((dep) => done.has(dep)))
    .map((s) => s.position)
    .sort((a, b) => a - b);
}
