import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import YearProgramPrintPage from './page';

vi.mock('@/lib/session', () => ({
  getSelectedYearId: () => 1,
}));

const mockPrintHeader = vi.fn();
vi.mock('@/services/profile.service', () => ({
  profileService: {
    printHeader: (...args: unknown[]) => mockPrintHeader(...args),
  },
}));

const mockYearItems = vi.fn();
vi.mock('@/services/program.service', () => ({
  programService: {
    yearItems: () => mockYearItems(),
  },
}));

describe('YearProgramPrintPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrintHeader.mockResolvedValue({
      wilaya: 'وهران',
      establishmentName: 'متوسطة الإخوة',
      schoolYearLabel: '2026/2027',
      documentTitle: '',
    });
  });

  it('renders year program table inside EditableDocument', async () => {
    mockYearItems.mockResolvedValue([
      {
        id: 1,
        technicalCardId: 10,
        categoryCode: 'GUIDANCE',
        titleAr: 'حصة إعلامية حول التوجيه',
        classIds: [],
        plannedStart: '2026-10-01',
        plannedEnd: '2026-10-15',
        status: 'DONE',
        statusReason: null,
        startedAt: null,
        doneAt: '2026-10-14',
        overdue: false,
        progress: { done: 3, total: 3 },
      },
    ]);

    render(<YearProgramPrintPage />);

    await waitFor(() => {
      expect(screen.getByText('البرنامج السنوي لنشاطات مستشار التوجيه')).toBeInTheDocument();
    });
    expect(screen.getByText('حصة إعلامية حول التوجيه')).toBeInTheDocument();
    expect(screen.getByText('منجزة')).toBeInTheDocument();
    expect(screen.getByText('3/3')).toBeInTheDocument();
  });
});
