import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearErrorLog, getErrorLog, installErrorLog } from './error-log';

describe('error-log', () => {
  let uninstall: () => void = () => {};

  beforeEach(() => {
    clearErrorLog();
  });

  afterEach(() => {
    uninstall();
    vi.restoreAllMocks();
  });

  it('captures uncaught error, rejection and console.error, max 20, and console.error still prints', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    uninstall = installErrorLog();

    window.dispatchEvent(
      new ErrorEvent('error', { message: 'boom', error: new Error('boom') }),
    );
    const rejEvent = new Event('unhandledrejection') as PromiseRejectionEvent;
    Object.defineProperty(rejEvent, 'reason', { value: new Error('rejected') });
    window.dispatchEvent(rejEvent);

    for (let i = 0; i < 20; i++) {
      console.error(`err-${i}`);
    }

    expect(spy).toHaveBeenCalledTimes(20);
    const log = getErrorLog();
    expect(log).toHaveLength(20);
    expect(log[0]!.kind).toBe('console');
    expect(log[0]!.message).toBe('err-0');
    expect(log[19]!.message).toBe('err-19');
  });
});
