import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import InterviewsPrintPage from './page';

vi.mock('@/lib/session', () => ({
  getSelectedYearId: () => 1,
}));

const mockPrintHeader = vi.fn();
vi.mock('@/services/profile.service', () => ({
  profileService: {
    printHeader: (...args: unknown[]) => mockPrintHeader(...args),
  },
}));

const mockList = vi.fn();
vi.mock('@/services/interviews.service', () => ({
  interviewsService: {
    list: (...args: unknown[]) => mockList(...args),
  },
}));

describe('InterviewsPrintPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrintHeader.mockResolvedValue({
      wilaya: 'قسنطينة',
      establishmentName: 'ثانوية يوغرطة',
      schoolYearLabel: '2026/2027',
      documentTitle: '',
    });
  });

  it('renders interviews table and omits confidentialNotes', async () => {
    mockList.mockResolvedValue({
      total: 1,
      counts: { all: 1, scheduled: 0, inProgress: 0, done: 1, cancelled: 0 },
      items: [
        {
          id: 5,
          number: 12,
          kind: 'INDIVIDUAL',
          withParent: true,
          status: 'DONE',
          outcome: 'RESOLVED',
          student: { id: 1, fullName: 'كريم بن عمار', normalizedName: 'كريم بن عمار' },
          diagnosisSnapshot: {
            id: 1,
            version: 1,
            titleAr: 'تأخر دراسي',
            categoryAr: 'تربوي',
            supports: [],
            supportStudents: [],
            supportCounselors: [],
            requiredProcedures: [],
            directionSheds: [],
          },
          confidentialNotes: 'ملاحظة سرية جداً لا يجب طباعتها',
          tickedSupportKeys: [],
          selectedResourceIds: {
            supportStudentIds: [],
            supportCounselorIds: [],
            requiredProcedureIds: [],
            directionShedIds: [],
          },
          notes: null,
          nextStep: null,
          followUpId: null,
          clientSubmissionId: null,
          createdAt: '2026-10-01T10:00:00Z',
          updatedAt: '2026-10-01T10:00:00Z',
        },
      ],
    });

    render(<InterviewsPrintPage />);

    await waitFor(() => {
      expect(screen.getByText('تقرير المقابلات الإرشادية')).toBeInTheDocument();
    });
    expect(screen.getByText('كريم بن عمار')).toBeInTheDocument();
    expect(screen.getByText('تأخر دراسي')).toBeInTheDocument();
    expect(screen.queryByText('ملاحظة سرية جداً لا يجب طباعتها')).not.toBeInTheDocument();
  });
});
