import { describe, expect, it, vi } from 'vitest';
import { StepCheck } from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { StepCheckRegistry } from './step-check-registry';

const scope: OwnerScope = {
  adviserId: 1,
  yearId: 10,
  readOnly: false,
};

describe('StepCheckRegistry', () => {
  it('returns { passed: false, sourceRef: null } for unregistered CHECK or OPEN_ANALYSIS', async () => {
    const registry = new StepCheckRegistry();

    await expect(
      registry.evaluate(scope, { kind: 'CHECK', target: `${StepCheck.GRADES_COMPLETE}?term=T1` }),
    ).resolves.toEqual({ passed: false, sourceRef: null });

    await expect(
      registry.evaluate(scope, { kind: 'OPEN_ANALYSIS', target: 'PAST_SCHOOLING' }),
    ).resolves.toEqual({ passed: false, sourceRef: null });
  });

  it('returns { passed: false, sourceRef: null } for unknown kind or invalid target', async () => {
    const registry = new StepCheckRegistry();
    const checkFn = vi.fn().mockResolvedValue(true);
    const kindFn = vi.fn().mockResolvedValue(true);
    registry.registerCheck(StepCheck.GRADES_COMPLETE, checkFn);
    registry.registerKind('OPEN_ANALYSIS', kindFn);

    await expect(
      registry.evaluate(scope, { kind: 'UNKNOWN_KIND', target: 'anything' }),
    ).resolves.toEqual({ passed: false, sourceRef: null });

    await expect(
      registry.evaluate(scope, { kind: 'CHECK', target: 'invalid.check' }),
    ).resolves.toEqual({ passed: false, sourceRef: null });

    await expect(
      registry.evaluate(scope, { kind: 'OPEN_ANALYSIS', target: null }),
    ).resolves.toEqual({ passed: false, sourceRef: null });

    expect(checkFn).not.toHaveBeenCalled();
    expect(kindFn).not.toHaveBeenCalled();
  });

  it('dispatches registered CHECK by StepCheck + parsed term and builds sourceRef', async () => {
    const registry = new StepCheckRegistry();
    const handler = vi.fn().mockResolvedValue(true);
    registry.registerCheck(StepCheck.GRADES_COMPLETE, handler);

    const result = await registry.evaluate(scope, {
      kind: 'CHECK',
      target: `${StepCheck.GRADES_COMPLETE}?term=T1`,
    });

    expect(handler).toHaveBeenCalledWith(scope, { term: 'T1' });
    expect(result).toEqual({ passed: true, sourceRef: 'grades.complete:T1' });
  });

  it('returns { passed: false, sourceRef: null } when registered CHECK handler returns false', async () => {
    const registry = new StepCheckRegistry();
    registry.registerCheck(StepCheck.STUDENTS_IMPORTED, vi.fn().mockResolvedValue(false));

    const result = await registry.evaluate(scope, {
      kind: 'CHECK',
      target: StepCheck.STUDENTS_IMPORTED,
    });

    expect(result).toEqual({ passed: false, sourceRef: null });
  });

  it('omits term suffix from sourceRef for CHECK without term', async () => {
    const registry = new StepCheckRegistry();
    const handler = vi.fn().mockResolvedValue(true);
    registry.registerCheck(StepCheck.STUDENTS_IMPORTED, handler);

    const result = await registry.evaluate(scope, {
      kind: 'CHECK',
      target: StepCheck.STUDENTS_IMPORTED,
    });

    expect(handler).toHaveBeenCalledWith(scope, { term: undefined });
    expect(result).toEqual({ passed: true, sourceRef: 'students.imported' });
  });

  it('dispatches registered OPEN_ANALYSIS kind handler with step.target', async () => {
    const registry = new StepCheckRegistry();
    const handler = vi.fn().mockResolvedValue(true);
    registry.registerKind('OPEN_ANALYSIS', handler);

    const result = await registry.evaluate(scope, {
      kind: 'OPEN_ANALYSIS',
      target: 'TERM_ANALYSIS?term=T2',
    });

    expect(handler).toHaveBeenCalledWith(scope, { target: 'TERM_ANALYSIS?term=T2' });
    expect(result).toEqual({ passed: true, sourceRef: 'TERM_ANALYSIS:T2' });
  });

  it('uses parsed.kind instead of whitespace-only targets for default step kinds', async () => {
    const registry = new StepCheckRegistry();
    registry.registerKind('DOWNLOAD', vi.fn().mockResolvedValue(true));

    const result = await registry.evaluate(scope, {
      kind: 'DOWNLOAD',
      target: '   ',
    });

    expect(result).toEqual({ passed: true, sourceRef: 'DOWNLOAD' });
  });
});
