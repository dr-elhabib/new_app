import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GroupStats, TermAnalysisResponse, TermAnalysisResult, TermKey } from '@oriachad/shared';
import TermAnalysisPage from './page';

let search = new URLSearchParams('');
const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  usePathname: () => '/analyses/term-analysis',
  useSearchParams: () => search,
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const bands = () =>
  ({
    '18_20': { count: 0, pct: 0 },
    '16_18': { count: 0, pct: 0 },
    '14_16': { count: 0, pct: 0 },
    '12_14': { count: 1, pct: 50 },
    '10_12': { count: 0, pct: 0 },
    lt_10: { count: 1, pct: 50 },
  }) satisfies GroupStats['bands'];

const stats = (over: Partial<GroupStats> = {}): GroupStats => ({
  headcount: 3,
  withAverage: 2,
  average: 10.25,
  highest: 12,
  lowest: 8.5,
  passCount: 1,
  passRate: 50,
  below10Count: 1,
  repeaters: 1,
  bands: bands(),
  previousAverage: null,
  progress: null,
  ...over,
});

const diagnosis = {
  id: 4,
  version: 1,
  titleAr: 'صعوبات دراسية',
  categoryAr: 'دراسي',
  supports: [],
  supportStudents: [],
  supportCounselors: [],
  requiredProcedures: [],
  directionSheds: [],
};

function result(term: TermKey): TermAnalysisResult {
  return {
    term,
    establishment: { ...stats(), byGender: { M: stats(), F: stats() } },
    levels: [{ ...stats(), levelCode: '4AM' }],
    streams: [],
    classes: [{ ...stats(), classId: 1, code: '4AM1', levelCode: '4AM', streamCode: null, rankInLevel: 1 }],
    subjects: [
      {
        subjectCode: 'MATH',
        nameAr: 'الرياضيات',
        levelCode: '4AM',
        count: 2,
        mean: 10,
        passRate: 50,
        bands: bands(),
        rankInLevel: 1,
        previousMean: null,
        progress: null,
      },
    ],
    students: [
      {
        studentId: 7,
        nameAr: 'أحمد بن زهرة',
        classId: 1,
        average: 8.5,
        source: 'IMPORTED',
        complete: true,
        computed: 7,
        mismatch: true,
        previousAverage: null,
        progress: null,
        ranks: { class: 2, level: 2, stream: null, school: 2 },
        marks: [{ subjectCode: 'MATH', mark: 7, previous: null, delta: null }],
      },
    ],
    progress: term === 'T2' ? { declined: [], improved: [] } : null,
    mismatches: [{ studentId: 7, nameAr: 'أحمد بن زهرة', official: 8.5, computed: 7 }],
    excluded: { noAverage: [9], incompleteAverage: [] },
    findings: [
      {
        target: { kind: 'STUDENT', id: 7, labelAr: 'أحمد بن زهرة' },
        ruleId: 11,
        diagnosis,
        values: [{ metric: { kind: 'GENERAL_AVERAGE' }, value: 8.5, inBand: true }],
        whyAr: 'معدل الفصل 8.50 ✓ (معدل الفصل < 10)',
      },
    ],
    byDiagnosis: [
      {
        diagnosis,
        students: [{ studentId: 7, nameAr: 'أحمد بن زهرة', whyAr: ['معدل الفصل 8.50 ✓ (معدل الفصل < 10)'] }],
        others: [],
      },
    ],
    proposedGroups: [{ ruleId: 11, nameAr: 'صعوبات دراسية', diagnosisId: 4, studentIds: [7] }],
  };
}

function response(term: TermKey, over: Partial<TermAnalysisResponse> = {}): TermAnalysisResponse {
  return {
    term,
    readiness: [{ code: 'TERM_NOT_LOCKED', level: 'WARNING', fixHref: '/data/grades' }],
    result: result(term),
    saved: null,
    rules: [{ id: 11, target: 'STUDENT', textAr: 'معدل الفصل < 10', diagnosisId: 4, proposeGroup: true }],
    ...over,
  };
}

function serve(get: (term: TermKey) => TermAnalysisResponse) {
  mockApiFetch.mockImplementation(async (url: string) => {
    const m = /^\/analyses\/term-analysis\?term=(T1|T2|T3|ANNUAL)$/.exec(url);
    if (m) return get(m[1] as TermKey);
    if (url === '/analyses/term-analysis/save') return { savedAt: '2026-12-02T10:00:00.000Z' };
    return { id: 1 };
  });
}

const posted = (url: string) => {
  const call = mockApiFetch.mock.calls.find(([u]) => u === url);
  return call ? JSON.parse((call[1] as { body: string }).body) : undefined;
};

describe('TermAnalysisPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search = new URLSearchParams('');
  });

  it('a blocking readiness shows what is missing, no numbers, and saving is disabled', async () => {
    serve((term) =>
      response(term, {
        readiness: [{ code: 'NO_TERM_GRADES', level: 'BLOCKING', fixHref: '/data/grades/import' }],
        result: null,
      }),
    );
    render(<TermAnalysisPage />);
    expect(await screen.findByText('لم تُستورد نتائج هذا الفصل')).toBeInTheDocument();
    expect(screen.queryByText('معدل المؤسسة')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ النتيجة' })).toBeDisabled();
  });

  it('shows the summary with denominators and the «أقل من 10» label, never «المستدركون»', async () => {
    serve((term) => response(term));
    render(<TermAnalysisPage />);
    expect(await screen.findByText('معدل المؤسسة')).toBeInTheDocument();
    expect(screen.getAllByText('أقل من 10').length).toBeGreaterThan(0);
    expect(screen.getAllByText('2 من 3').length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain('المستدركون');
  });

  it('T1 has no progress tab; switching term writes it to the URL', async () => {
    serve((term) => response(term));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await screen.findByText('معدل المؤسسة');
    expect(mockApiFetch).toHaveBeenCalledWith('/analyses/term-analysis?term=T1');
    expect(screen.queryByRole('tab', { name: 'التطور' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'الفصل الثاني' }));
    expect(replace).toHaveBeenCalledWith('/analyses/term-analysis?term=T2', { scroll: false });
  });

  it('T2 from the URL loads T2 and shows the progress tab', async () => {
    search = new URLSearchParams('term=T2');
    serve((term) => response(term));
    render(<TermAnalysisPage />);
    await screen.findByText('معدل المؤسسة');
    expect(mockApiFetch).toHaveBeenCalledWith('/analyses/term-analysis?term=T2');
    expect(screen.getByRole('tab', { name: 'التطور' })).toBeInTheDocument();
  });

  it('saves the result of the shown term', async () => {
    serve((term) => response(term));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await user.click(await screen.findByRole('button', { name: 'حفظ النتيجة' }));
    await waitFor(() => expect(posted('/analyses/term-analysis/save')).toEqual({ term: 'T1' }));
  });

  it('a saved copy older than the grades shows the stale notice', async () => {
    serve((term) => response(term, { saved: { savedAt: '2026-12-01T10:00:00.000Z', stale: true } }));
    render(<TermAnalysisPage />);
    expect(await screen.findByText('تغيّرت النقاط بعد آخر حفظ — احفظ النتيجة من جديد')).toBeInTheDocument();
  });

  it('diagnoses need a saved result before they turn into actions', async () => {
    search = new URLSearchParams('tab=diagnoses');
    serve((term) => response(term));
    render(<TermAnalysisPage />);
    expect(await screen.findByText('احفظ النتيجة أولاً لإنشاء فوج أو برمجة مقابلة.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إنشاء فوج «صعوبات دراسية»' })).toBeDisabled();
  });

  it('diagnoses show their why line and turn into a group or an interview', async () => {
    search = new URLSearchParams('tab=diagnoses');
    serve((term) => response(term, { saved: { savedAt: '2026-12-02T10:00:00.000Z', stale: false } }));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    expect(await screen.findByRole('tab', { name: 'التشخيصات' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('معدل الفصل 8.50 ✓ (معدل الفصل < 10)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'إنشاء فوج «صعوبات دراسية»' }));
    await waitFor(() => expect(posted('/analyses/term-analysis/groups')).toEqual({ term: 'T1', ruleId: 11 }));

    await user.click(screen.getByRole('button', { name: 'برمجة مقابلة لـ أحمد بن زهرة' }));
    await waitFor(() =>
      expect(posted('/analyses/term-analysis/interviews')).toMatchObject({ term: 'T1', ruleId: 11, studentId: 7 }),
    );
    expect(posted('/analyses/term-analysis/interviews').clientSubmissionId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('a load error is shown', async () => {
    mockApiFetch.mockRejectedValue(new Error('تعذر الاتصال'));
    render(<TermAnalysisPage />);
    expect(await screen.findByText('تعذر الاتصال')).toBeInTheDocument();
  });
});
