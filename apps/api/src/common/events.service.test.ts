import { describe, expect, it, vi } from 'vitest';
import { AnalysisCode, Term } from '@oriachad/shared';
import { AppEvents } from './events.service';
import { DomainEvent } from './events.types';

describe('AppEvents', () => {
  it('delivers typed domain payloads to onDomain listeners via emitDomain', async () => {
    const events = new AppEvents();
    const received: unknown[] = [];

    events.onDomain(DomainEvent.ANALYSIS_SAVED, async (payload) => {
      received.push(payload);
    });

    await events.emitDomain(DomainEvent.ANALYSIS_SAVED, {
      adviserId: 3,
      schoolYearId: 9,
      analysisCode: AnalysisCode.TERM_ANALYSIS,
      term: Term.T1,
    });

    expect(received).toEqual([
      {
        adviserId: 3,
        schoolYearId: 9,
        analysisCode: AnalysisCode.TERM_ANALYSIS,
        term: Term.T1,
      },
    ]);
  });

  it('continues supporting legacy untyped string events', async () => {
    const events = new AppEvents();
    const listener = vi.fn();
    events.on('member.activated', listener);

    await events.emitAsync('member.activated', { userId: 42 });

    expect(listener).toHaveBeenCalledWith({ userId: 42 });
  });
});
