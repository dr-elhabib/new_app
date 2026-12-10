import { apportion } from './apportion';
import type { PromotionStatus } from './types';

export function classifyPromotion(p: {
  average: number | null;
  ageAtReference: number;
  repeatCount: number;
  rule: { admissionAverage: number; maxAge: number; maxRepeats: number };
}): PromotionStatus {
  if (p.average === null || !Number.isFinite(p.average)) {
    return 'UNKNOWN';
  }
  if (p.average >= p.rule.admissionAverage) {
    return 'PASS';
  }
  if (p.ageAtReference <= p.rule.maxAge && p.repeatCount < p.rule.maxRepeats) {
    return 'REPEAT';
  }
  return 'LEAVE';
}

export function spreadUnknown(counts: {
  pass: number;
  repeat: number;
  leave: number;
  unknown: number;
}): { pass: number; repeat: number; leave: number } {
  const observed = counts.pass + counts.repeat + counts.leave;
  if (counts.unknown <= 0) {
    return { pass: counts.pass, repeat: counts.repeat, leave: counts.leave };
  }
  if (observed === 0) {
    return { pass: 0, repeat: counts.unknown, leave: 0 };
  }
  const [addPass = 0, addRepeat = 0, addLeave = 0] = apportion(counts.unknown, [
    counts.pass,
    counts.repeat,
    counts.leave,
  ]);
  return {
    pass: counts.pass + addPass,
    repeat: counts.repeat + addRepeat,
    leave: counts.leave + addLeave,
  };
}

export function applyExamPassRate(
  counts: { pass: number; repeat: number; leave: number },
  ratePct: number,
): { pass: number; repeat: number; leave: number } {
  const total = counts.pass + counts.repeat + counts.leave;
  if (total === 0) return { pass: 0, repeat: 0, leave: 0 };
  const pass = Math.min(total, Math.max(0, Math.round((total * ratePct) / 100)));
  const rest = total - pass;
  if (rest === 0) return { pass, repeat: 0, leave: 0 };
  if (counts.repeat === 0 && counts.leave === 0) {
    return { pass, repeat: rest, leave: 0 };
  }
  const [repeat = 0, leave = 0] = apportion(rest, [counts.repeat, counts.leave]);
  return { pass, repeat, leave };
}
