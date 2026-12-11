import { describe, expect, it } from 'vitest';
import { availabilitySlotsSchema } from '../../schemas/review-cards';
import {
  allocateSubjectMinutes,
  computeStudentImpact,
  countEffectiveStudyDays,
  scheduleWeeklySlots,
} from './index';

describe('review-cards domain engine', () => {
  it('test_20_out_of_20_student_does_not_divide_by_zero', () => {
    const result = allocateSubjectMinutes({
      subjects: [
        { subjectCode: 'MATH', coefficient: 7, mark: 20, isAbsent: false },
        { subjectCode: 'PHY', coefficient: 6, mark: 20, isAbsent: false },
        { subjectCode: 'AR', coefficient: 3, mark: 20, isAbsent: false },
      ],
      totalWeeklyMinutes: 600,
      settings: {
        primaryMinMinutes: 90,
        secondary1MinMinutes: 60,
        secondary2MinMinutes: 45,
        primaryCoeffThreshold: 5,
        secondary1CoeffThreshold: 3,
        excludedSubjectCodes: ['SPORT', 'ART', 'TAM'],
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.subjects.length).toBe(3);
    const total = result.subjects.reduce((acc, s) => acc + s.allocatedMinutes, 0);
    expect(total).toBe(600);
    expect(result.subjects.every((s) => s.weight > 0 && Number.isFinite(s.percentage))).toBe(true);
  });

  it('test_hamilton_remainder_preserves_exact_total_minutes', () => {
    const result = allocateSubjectMinutes({
      subjects: [
        { subjectCode: 'MATH', coefficient: 7, mark: 8.5, isAbsent: false },
        { subjectCode: 'PHY', coefficient: 6, mark: 10.0, isAbsent: false },
        { subjectCode: 'SVT', coefficient: 6, mark: 11.25, isAbsent: false },
        { subjectCode: 'AR', coefficient: 3, mark: 13.0, isAbsent: false },
        { subjectCode: 'FR', coefficient: 2, mark: 9.0, isAbsent: false },
      ],
      totalWeeklyMinutes: 317,
      settings: {
        primaryMinMinutes: 90,
        secondary1MinMinutes: 60,
        secondary2MinMinutes: 45,
        primaryCoeffThreshold: 5,
        secondary1CoeffThreshold: 3,
        excludedSubjectCodes: ['SPORT', 'ART', 'TAM'],
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const total = result.subjects.reduce((acc, s) => acc + s.allocatedMinutes, 0);
    expect(total).toBe(317);
  });

  it('test_missing_or_absent_marks_excluded_not_zero', () => {
    const result = allocateSubjectMinutes({
      subjects: [
        { subjectCode: 'MATH', coefficient: 7, mark: 10, isAbsent: false },
        { subjectCode: 'PHY', coefficient: 6, mark: null, isAbsent: false },
        { subjectCode: 'SVT', coefficient: 6, mark: 12, isAbsent: true },
        { subjectCode: 'SPORT', coefficient: 1, mark: 18, isAbsent: false },
      ],
      totalWeeklyMinutes: 300,
      settings: {
        primaryMinMinutes: 90,
        secondary1MinMinutes: 60,
        secondary2MinMinutes: 45,
        primaryCoeffThreshold: 5,
        secondary1CoeffThreshold: 3,
        excludedSubjectCodes: ['SPORT', 'ART', 'TAM'],
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.subjects.map((s) => s.subjectCode)).toEqual(['MATH']);
    expect(result.subjects[0]?.allocatedMinutes).toBe(300);
  });

  it('test_all_subjects_missing_or_excluded_returns_empty_without_nan', () => {
    const result = allocateSubjectMinutes({
      subjects: [
        { subjectCode: 'PHY', coefficient: 6, mark: null, isAbsent: false },
        { subjectCode: 'SPORT', coefficient: 1, mark: 18, isAbsent: false },
      ],
      totalWeeklyMinutes: 300,
      settings: {
        primaryMinMinutes: 90,
        secondary1MinMinutes: 60,
        secondary2MinMinutes: 45,
        primaryCoeffThreshold: 5,
        secondary1CoeffThreshold: 3,
        excludedSubjectCodes: ['SPORT', 'ART', 'TAM'],
      },
    });

    expect(result).toEqual({ ok: false, reason: 'NO_ELIGIBLE_SUBJECTS' });
  });

  it('test_spaced_repetition_avoids_same_day_stacking', () => {
    const slots = scheduleWeeklySlots({
      allocations: [
        { subjectCode: 'MATH', coefficient: 7, weaknessScore: 0.5, allocatedMinutes: 180 },
        { subjectCode: 'AR', coefficient: 3, weaknessScore: 0.4, allocatedMinutes: 60 },
      ],
      availabilitySlots: [
        { dayOfWeek: 0, startTime: '17:00', endTime: '20:00' }, // 180 min
        { dayOfWeek: 2, startTime: '17:00', endTime: '19:00' }, // 120 min
      ],
      unitMinutesBySubject: { MATH: 90, AR: 60 },
    });

    const mathDays = slots.filter((s) => s.subjectCode === 'MATH').map((s) => s.dayOfWeek);
    expect(mathDays).toEqual([0, 2]);
    expect(slots.reduce((acc, s) => acc + s.durationMinutes, 0)).toBe(240);
  });

  it('test_availability_slot_rejects_inverted_or_overlapping_windows', () => {
    const inverted = availabilitySlotsSchema.safeParse([
      { dayOfWeek: 0, startTime: '18:00', endTime: '17:00' },
    ]);
    expect(inverted.success).toBe(false);

    const overlapping = availabilitySlotsSchema.safeParse([
      { dayOfWeek: 1, startTime: '17:00', endTime: '19:00' },
      { dayOfWeek: 1, startTime: '18:30', endTime: '20:00' },
    ]);
    expect(overlapping.success).toBe(false);

    expect(() =>
      scheduleWeeklySlots({
        allocations: [{ subjectCode: 'MATH', coefficient: 7, weaknessScore: 0.5, allocatedMinutes: 60 }],
        availabilitySlots: [
          { dayOfWeek: 1, startTime: '17:00', endTime: '19:00' },
          { dayOfWeek: 1, startTime: '18:30', endTime: '20:00' },
        ],
        unitMinutesBySubject: { MATH: 60 },
      }),
    ).toThrow();
  });

  it('test_effective_study_days_subtracts_holidays', () => {
    const res = countEffectiveStudyDays('2026-02-01', '2026-02-20', [
      { startsOn: '2026-02-05', endsOn: '2026-02-08' }, // 4 days
    ]);
    expect(res).toEqual({ totalDays: 20, holidayDays: 4, effectiveDays: 16 });
  });

  it('test_impact_delta_computation', () => {
    const impact = computeStudentImpact({
      referenceAverage: 9.5,
      targetAverage: 11.25,
      subjects: [
        { subjectCode: 'MATH', allocatedMinutes: 180, referenceMark: 7.0, targetMark: 11.5 },
        { subjectCode: 'PHY', allocatedMinutes: 120, referenceMark: 9.0, targetMark: 8.5 },
      ],
    });
    expect(impact.averageDelta).toBe(1.75);
    expect(impact.improved).toBe(true);
    expect(impact.subjects[0]?.markDelta).toBe(4.5);
    expect(impact.subjects[1]?.markDelta).toBe(-0.5);
  });
});
