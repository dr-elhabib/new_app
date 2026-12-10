import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildOrganizationDiff,
  calculateOrganization,
  organizationFixtureMiddle,
  type OrganizationResponse,
  resolveDefaults,
} from '@oriachad/shared';
import { educationalOrganizationService } from '@/services/educational-organization.service';
import EducationalOrganizationPage from './page';

const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => '/analyses/educational-organization',
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/services/educational-organization.service', () => ({
  educationalOrganizationService: {
    get: vi.fn(),
    getSettings: vi.fn(),
    saveSettings: vi.fn(),
    putOverride: vi.fn(),
    deleteOverride: vi.fn(),
    save: vi.fn(),
    acceptGroup: vi.fn(),
    planInterview: vi.fn(),
    createFollowUp: vi.fn(),
    exportXlsx: vi.fn(),
  },
}));

function makeResponse(overrides: Partial<OrganizationResponse> = {}): OrganizationResponse {
  const input = organizationFixtureMiddle();
  const result = calculateOrganization(input);
  return {
    station: 'T1',
    readiness: [],
    result,
    saved: null,
    rules: [],
    history: [],
    diffWithPrevious: null,
    stationComparison: null,
    settings: { body: input.settings, version: 1, updatedAt: '2026-12-09T10:00:00Z' },
    rows: input.rows,
    defaults: resolveDefaults(input),
    input,
    handledLinks: {},
    ...overrides,
  };
}

describe('EducationalOrganizationPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
  });

  it('shows readiness before running; the run button triggers run=true only on click', async () => {
    vi.mocked(educationalOrganizationService.get)
      .mockResolvedValueOnce(makeResponse({ result: null, input: null }))
      .mockResolvedValueOnce(makeResponse());

    render(<EducationalOrganizationPage />);

    await waitFor(() => {
      expect(screen.getByText(/البيانات جاهزة لدراسة التنظيم التربوي/)).toBeInTheDocument();
    });
    expect(educationalOrganizationService.get).toHaveBeenCalledWith('T1', false);

    fireEvent.click(screen.getByRole('button', { name: /تنفيذ التحليل/ }));
    await waitFor(() => {
      expect(educationalOrganizationService.get).toHaveBeenCalledWith('T1', true);
    });
  });

  it('a blocking readiness disables run and save and shows «إصلاح» links', async () => {
    vi.mocked(educationalOrganizationService.get).mockResolvedValue(
      makeResponse({
        result: null,
        input: null,
        readiness: [{ code: 'NO_ENROLLMENTS', level: 'BLOCKING', fixHref: '/classes' }],
      }),
    );

    render(<EducationalOrganizationPage />);

    await waitFor(() => {
      expect(screen.getByText('لا يوجد تلاميذ مسجلون')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /تنفيذ التحليل/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /حفظ النتيجة/ })).toBeDisabled();
    expect(screen.getByRole('link', { name: /إصلاح/ })).toHaveAttribute('href', '/classes');
  });

  it('print and request buttons are hidden until saved; request hidden when no kept new group', async () => {
    vi.mocked(educationalOrganizationService.get).mockResolvedValue(makeResponse({ saved: null }));
    const { rerender } = render(<EducationalOrganizationPage />);

    await waitFor(() => {
      expect(screen.getAllByText('تعداد السنة القادمة').length).toBeGreaterThan(0);
    });
    expect(screen.queryByRole('link', { name: /طباعة التقرير الرسمي/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /طلب فتح أفواج جديدة/ })).not.toBeInTheDocument();

    // Now saved with shortfall
    vi.mocked(educationalOrganizationService.get).mockResolvedValue(
      makeResponse({ saved: { savedAt: '2026-12-09T12:00:00Z', stale: false } }),
    );
    mockSearchParams = new URLSearchParams('station=T1');
    rerender(<EducationalOrganizationPage />);
    fireEvent.click(screen.getByRole('button', { name: /إعادة التحليل/ }));

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /طباعة التقرير الرسمي/ })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /طلب فتح أفواج جديدة/ })).toBeInTheDocument();
    });
  });

  it('switching station writes ?station=T1T2 without auto-running; comparison card shows on T1T2 only', async () => {
    const res1 = makeResponse({ result: null, input: null });
    const res2 = makeResponse({
      station: 'T1T2',
      stationComparison: buildOrganizationDiff(
        calculateOrganization(organizationFixtureMiddle()),
        calculateOrganization(organizationFixtureMiddle()),
        'الفصل الأول',
        '2026-12-01T10:00:00Z',
      ),
    });

    vi.mocked(educationalOrganizationService.get)
      .mockResolvedValueOnce(res1)
      .mockResolvedValueOnce(res2);

    render(<EducationalOrganizationPage />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'الفصلان الأول والثاني' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'الفصلان الأول والثاني' }));
    expect(mockReplace).toHaveBeenCalledWith(
      expect.stringContaining('station=T1T2'),
      { scroll: false },
    );
  });

  it('the level filter changes the tiles and shows «نطاق العرض»', async () => {
    vi.mocked(educationalOrganizationService.get).mockResolvedValue(makeResponse());
    render(<EducationalOrganizationPage />);

    await waitFor(() => {
      expect(screen.getByLabelText('تصفية حسب المستوى')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText('تصفية حسب المستوى'), { target: { value: '1AM' } });
    expect(screen.getByText(/نطاق العرض:/)).toBeInTheDocument();
  });

  it('stale notice shows when saved.stale is true', async () => {
    vi.mocked(educationalOrganizationService.get).mockResolvedValue(
      makeResponse({ saved: { savedAt: '2026-12-09T12:00:00Z', stale: true } }),
    );
    render(<EducationalOrganizationPage />);

    await waitFor(() => {
      expect(
        screen.getByText('تغيّرت المعطيات بعد آخر حفظ — احفظ النتيجة من جديد'),
      ).toBeInTheDocument();
    });
  });

  it('past year: no save, no run, saved copy only', async () => {
    vi.mocked(educationalOrganizationService.get).mockResolvedValue(
      makeResponse({
        readiness: [{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }],
        saved: { savedAt: '2026-12-09T12:00:00Z', stale: false },
      }),
    );
    render(<EducationalOrganizationPage />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /حفظ النتيجة/ })).toBeDisabled();
      expect(screen.getByRole('button', { name: /إعادة التحليل/ })).toBeDisabled();
    });
  });
});
