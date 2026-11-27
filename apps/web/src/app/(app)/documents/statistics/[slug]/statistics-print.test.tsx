import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StatisticsPrintPage from './page';

let mockSlug = 'general';

vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: mockSlug }),
}));

vi.mock('@/lib/session', () => ({
  getSelectedYearId: () => 1,
}));

const mockPrintHeader = vi.fn();
vi.mock('@/services/profile.service', () => ({
  profileService: {
    printHeader: (...args: unknown[]) => mockPrintHeader(...args),
  },
}));

const mockGeneral = vi.fn();
const mockStudentsOrphans = vi.fn();
const mockProfessorsCoordinators = vi.fn();

vi.mock('@/services/statistics.service', () => ({
  statisticsService: {
    general: () => mockGeneral(),
    studentsMains: vi.fn(),
    studentsBreaks: vi.fn(),
    studentsDiseases: vi.fn(),
    studentsNeeds: vi.fn(),
    studentsOrphans: () => mockStudentsOrphans(),
    professorsMains: vi.fn(),
    professorsBreaks: vi.fn(),
    professorsCoordinators: () => mockProfessorsCoordinators(),
  },
}));

describe('StatisticsPrintPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrintHeader.mockResolvedValue({
      wilaya: 'الجزائر وسط',
      establishmentName: 'ثانوية الأمير',
      schoolYearLabel: '2026/2027',
      documentTitle: '',
    });
  });

  it('renders general statistics with official header', async () => {
    mockSlug = 'general';
    mockGeneral.mockResolvedValue({
      classesCount: 12,
      activeStudentsCount: 340,
      maleStudentsCount: 160,
      femaleStudentsCount: 180,
      transferredStudentsCount: 4,
      removedStudentsCount: 2,
      professorsCount: 28,
      coordinatorsCount: 6,
      interviewsCount: 45,
      openFollowUpsCount: 5,
      closedFollowUpsCount: 8,
    });

    render(<StatisticsPrintPage />);

    await waitFor(() => {
      expect(screen.getByText('الإحصائيات العامة للمؤسسة')).toBeInTheDocument();
    });
    expect(screen.getByText('340')).toBeInTheDocument();
    expect(screen.getByText('ثانوية الأمير')).toBeInTheDocument();
  });

  it('renders students orphans list', async () => {
    mockSlug = 'students-orphans';
    mockStudentsOrphans.mockResolvedValue({
      total: 1,
      items: [
        {
          id: 7,
          fullName: 'يوسف بن علي',
          sex: 'M',
          birthDate: '2010-05-12',
          classCode: '1AM1',
          status: 'ACTIVE',
          detailAr: 'يتيم الأب',
        },
      ],
    });

    render(<StatisticsPrintPage />);

    await waitFor(() => {
      expect(screen.getByText('قائمة التلاميذ الأيتام')).toBeInTheDocument();
    });
    expect(screen.getByText('يوسف بن علي')).toBeInTheDocument();
    expect(screen.getByText('يتيم الأب')).toBeInTheDocument();
  });

  it('renders error for unknown statistics slug', async () => {
    mockSlug = 'unknown-slug';
    render(<StatisticsPrintPage />);

    await waitFor(() => {
      expect(screen.getByText('وثيقة الإحصائيات المطلوبة غير موجودة.')).toBeInTheDocument();
    });
  });
});
