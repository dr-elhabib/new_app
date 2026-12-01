import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SchoolType,
  type JournalReport,
  type OfficialReportView,
  type PrintHeader,
} from '@oriachad/shared';
import JournalReportPage from './page';

let mockReport = 'monthly';
let mockPeriod: string | null = '2026-11';

vi.mock('next/navigation', () => ({
  useParams: () => ({ report: mockReport }),
  useSearchParams: () => ({ get: () => mockPeriod }),
}));

vi.mock('@/lib/session', () => ({
  getSelectedYearId: () => 1,
}));

const mockOfficialReport = vi.fn();
const mockReportFn = vi.fn();
vi.mock('@/services/journal.service', () => ({
  journalService: {
    officialReport: (...args: unknown[]) => mockOfficialReport(...args),
    report: (...args: unknown[]) => mockReportFn(...args),
  },
}));

const mockPrintHeader = vi.fn();
vi.mock('@/services/profile.service', () => ({
  profileService: {
    printHeader: (...args: unknown[]) => mockPrintHeader(...args),
  },
}));

const header: PrintHeader = {
  wilaya: 'الوادي',
  establishmentName: 'ثانوية الأمير عبد القادر',
  schoolYearLabel: '2026/2027',
  documentTitle: '',
};

const tally: JournalReport = {
  kind: 'monthly',
  period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
  rows: [{ activityType: 'INFORMATION_SESSION', count: 7, beneficiaries: 120, minutes: 300 }],
  entries: [],
};

const official: OfficialReportView = {
  kind: 'monthly',
  period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
  schoolType: SchoolType.SECONDARY,
  adviserName: 'سعاد بن علي',
  sector: { levels: [] },
  information: { students: [], sessions: [] },
  guidance: [],
  care: {
    studentInterviews: [],
    parentInterviews: 0,
    followUps: [],
    repeaters: { total: 0, girls: 0 },
  },
  evaluation: { councils: [], otherActivities: [] },
};

describe('JournalReportPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockReport = 'monthly';
    mockPeriod = '2026-11';
    mockPrintHeader.mockResolvedValue(header);
    mockReportFn.mockResolvedValue(tally);
    mockOfficialReport.mockResolvedValue(official);
  });

  it('monthly starts all three requests together', () => {
    const never = new Promise<never>(() => {});
    mockOfficialReport.mockReturnValue(never);
    mockReportFn.mockReturnValue(never);
    mockPrintHeader.mockReturnValue(never);
    render(<JournalReportPage />);
    expect(mockOfficialReport).toHaveBeenCalledTimes(1);
    expect(mockReportFn).toHaveBeenCalledTimes(1);
    expect(mockPrintHeader).toHaveBeenCalledTimes(1);
    expect(mockOfficialReport).toHaveBeenCalledWith('monthly', '2026-11');
  });

  it('monthly renders the official report under the official title', async () => {
    render(<JournalReportPage />);
    expect(await screen.findByRole('heading', { name: /محور الإعلام/ })).toBeInTheDocument();
    expect(screen.getByText('حصيلة النشاطات حسب النوع')).toBeInTheDocument();
    expect(screen.getByText('التقرير الشهري لنشاطات مستشاري التوجيه')).toBeInTheDocument();
  });

  it("daily keeps today's tally report", async () => {
    mockReport = 'daily';
    mockPeriod = '2026-11-05';
    render(<JournalReportPage />);
    expect(await screen.findByText('حصيلة النشاطات حسب النوع')).toBeInTheDocument();
    expect(screen.getByText(/التقرير اليومي للنشاطات/)).toBeInTheDocument();
    expect(mockOfficialReport).not.toHaveBeenCalled();
  });

  it('an unknown report shows the unknown message', async () => {
    mockReport = 'weekly';
    render(<JournalReportPage />);
    expect(await screen.findByText('تقرير غير معروف.')).toBeInTheDocument();
    expect(mockOfficialReport).not.toHaveBeenCalled();
    expect(mockReportFn).not.toHaveBeenCalled();
  });

  it('a failing term shows the error', async () => {
    mockReport = 'term';
    mockPeriod = 'T1';
    mockOfficialReport.mockRejectedValue(new Error('الفصل غير موجود'));
    render(<JournalReportPage />);
    expect(await screen.findByText('الفصل غير موجود')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/جاري التحضير/)).not.toBeInTheDocument());
  });
});
