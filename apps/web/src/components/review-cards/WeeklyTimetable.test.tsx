import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ReviewCardStatus, ReviewTaskType, Term, type ReviewCardView } from '@oriachad/shared';
import { WeeklyTimetable } from './WeeklyTimetable';

const sampleCard: ReviewCardView = {
  id: 1,
  studentId: 10,
  studentNameAr: 'أحمد بن علي',
  classId: 2,
  classNameAr: '4AM1',
  batchId: null,
  referenceTerm: Term.T1,
  targetTerm: Term.T2,
  startDate: '2026-02-01',
  endDate: '2026-02-25',
  effectiveStudyDays: 22,
  totalWeeklyMinutes: 150,
  status: ReviewCardStatus.DRAFT,
  insufficientSubjectsCount: 1,
  slotsCount: 1,
  topSubjectNameAr: 'الرياضيات',
  topSubjectMark: 9,
  createdAt: '2026-02-01T10:00:00Z',
  availabilitySlots: [
    { dayOfWeek: 0, startTime: '17:00', endTime: '19:00' },
    { dayOfWeek: 2, startTime: '17:00', endTime: '18:30' },
  ],
  subjects: [
    {
      id: 1,
      subjectCode: 'MATH',
      subjectNameAr: 'الرياضيات',
      coefficient: 7,
      referenceMark: 9,
      weaknessScore: 0.55,
      weight: 3.85,
      percentage: 0.7,
      allocatedMinutes: 90,
      insufficientTime: false,
    },
    {
      id: 2,
      subjectCode: 'AR',
      subjectNameAr: 'اللغة العربية',
      coefficient: 3,
      referenceMark: 14,
      weaknessScore: 0.3,
      weight: 0.9,
      percentage: 0.3,
      allocatedMinutes: 45,
      insufficientTime: true,
    },
  ],
  slots: [
    {
      id: 101,
      dayOfWeek: 0,
      startTime: '17:00',
      endTime: '18:30',
      subjectCode: 'MATH',
      subjectNameAr: 'الرياضيات',
      durationMinutes: 90,
      taskType: ReviewTaskType.REVISION,
    },
  ],
};

describe('WeeklyTimetable', () => {
  it('renders 7 RTL days, placed sessions, insufficientTime badge, and filters scheduled days', async () => {
    const user = userEvent.setup();
    render(<WeeklyTimetable card={sampleCard} onSaveSlots={vi.fn()} />);

    expect(screen.getByText('الأحد')).toBeInTheDocument();
    expect(screen.getByText('السبت')).toBeInTheDocument();
    expect(screen.getAllByText('الرياضيات').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('وقت غير كافٍ')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'الأيام المبرمجة فقط' }));
    expect(screen.getByText('الأحد')).toBeInTheDocument();
    expect(screen.queryByText('السبت')).not.toBeInTheDocument();
  });

  it('opens slot editor modal on click, moves session to another day, and saves', async () => {
    const user = userEvent.setup();
    const onSaveSlots = vi.fn().mockResolvedValue(undefined);
    render(<WeeklyTimetable card={sampleCard} onSaveSlots={onSaveSlots} />);

    await user.click(screen.getByText('17:00 - 18:30'));
    const daySelect = screen.getByLabelText('يوم الحصة');
    await user.selectOptions(daySelect, '2');
    await user.click(screen.getByRole('button', { name: 'تطبيق' }));
    await user.click(screen.getByRole('button', { name: 'حفظ التعديلات' }));

    expect(onSaveSlots).toHaveBeenCalledTimes(1);
    expect(onSaveSlots).toHaveBeenCalledWith([
      expect.objectContaining({
        dayOfWeek: 2,
        subjectCode: 'MATH',
      }),
    ]);
  });
});
