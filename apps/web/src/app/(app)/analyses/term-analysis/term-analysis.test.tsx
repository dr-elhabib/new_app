import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatClassCodeAr, type GroupStats, type TermAnalysisResponse, type TermAnalysisResult, type TermKey } from '@oriachad/shared';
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
    yearOverYear: null,
    history: [],
    diffWithPrevious: null,
    ...over,
  };
}

function serve(get: (term: TermKey) => TermAnalysisResponse) {
  mockApiFetch.mockImplementation(async (url: string) => {
    const m = /^\/analyses\/term-analysis\?term=(T1|T2|T3|ANNUAL)(?:&run=(true|false))?$/.exec(url);
    if (m) {
      const res = get(m[1] as TermKey);
      return m[2] === 'false' ? { ...res, result: null, yearOverYear: null } : res;
    }
    if (url === '/analyses/term-analysis/save') return { savedAt: '2026-12-02T10:00:00.000Z' };
    return { id: 1 };
  });
}

const posted = (url: string) => {
  const call = mockApiFetch.mock.calls.find(([u]) => u === url);
  return call ? JSON.parse((call[1] as { body: string }).body) : undefined;
};

async function runAnalyze(user: ReturnType<typeof userEvent.setup>) {
  const btn = await screen.findByRole('button', { name: 'تنفيذ التحليل' });
  await waitFor(() => expect(btn).toBeEnabled());
  await user.click(btn);
}

describe('TermAnalysisPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search = new URLSearchParams('');
  });

  it('shows data readiness before running and runs analysis only when clicking the analyze button', async () => {
    serve((term) => response(term));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);

    expect(await screen.findByText('جاهزية البيانات')).toBeInTheDocument();
    expect(screen.getByText(/الفصل غير مقفل/)).toBeInTheDocument();
    expect(mockApiFetch).toHaveBeenCalledWith('/analyses/term-analysis?term=T1&run=false');
    expect(mockApiFetch).not.toHaveBeenCalledWith('/analyses/term-analysis?term=T1&run=true');
    expect(screen.queryByText('معدل المؤسسة')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'بدء التحليل' }));
    expect(await screen.findByText('معدل المؤسسة')).toBeInTheDocument();
    expect(mockApiFetch).toHaveBeenCalledWith('/analyses/term-analysis?term=T1&run=true');
    expect(screen.getByRole('button', { name: 'إعادة التحليل' })).toBeInTheDocument();
  });

  it('a blocking readiness shows what is missing, no numbers, and running/saving are disabled', async () => {
    serve((term) =>
      response(term, {
        readiness: [{ code: 'NO_TERM_GRADES', level: 'BLOCKING', fixHref: '/data/grades/import' }],
        result: null,
      }),
    );
    render(<TermAnalysisPage />);
    expect(await screen.findByText('لم تُستورد نتائج هذا الفصل')).toBeInTheDocument();
    expect(screen.queryByText('معدل المؤسسة')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تنفيذ التحليل' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'حفظ النتيجة' })).toBeDisabled();
  });

  it('shows the summary with denominators and the «أقل من 10» label, never «المستدركون»', async () => {
    serve((term) => response(term));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);
    expect(await screen.findByText('معدل المؤسسة')).toBeInTheDocument();
    expect(screen.getAllByText(/رابعة متوسط/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('أقل من 10').length).toBeGreaterThan(0);
    expect(screen.getAllByText('2 من 3').length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain('المستدركون');
  });

  it('T1 has no progress tab; switching term writes it to the URL without auto-running', async () => {
    serve((term) => response(term));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);
    await screen.findByText('معدل المؤسسة');
    expect(mockApiFetch).toHaveBeenCalledWith('/analyses/term-analysis?term=T1&run=true');
    expect(screen.queryByRole('tab', { name: 'التطور' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'الفصل الثاني' }));
    expect(replace).toHaveBeenCalledWith('/analyses/term-analysis?term=T2', { scroll: false });
    expect(mockApiFetch).not.toHaveBeenCalledWith('/analyses/term-analysis?term=T2&run=true');
  });

  it('T2 from the URL loads T2 on button click and shows the progress tab', async () => {
    search = new URLSearchParams('term=T2');
    serve((term) => response(term));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);
    await screen.findByText('معدل المؤسسة');
    expect(mockApiFetch).toHaveBeenCalledWith('/analyses/term-analysis?term=T2&run=true');
    expect(screen.getByRole('tab', { name: 'التطور' })).toBeInTheDocument();
  });

  it('saves the result of the shown term', async () => {
    serve((term) => response(term));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);
    await user.click(await screen.findByRole('button', { name: 'حفظ النتيجة' }));
    await waitFor(() => expect(posted('/analyses/term-analysis/save')).toEqual({ term: 'T1' }));
  });

  it('a saved copy older than the grades shows the stale notice', async () => {
    serve((term) => response(term, { saved: { savedAt: '2026-12-01T10:00:00.000Z', stale: true } }));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);
    expect(await screen.findByText('تغيّرت النقاط بعد آخر حفظ — احفظ النتيجة من جديد')).toBeInTheDocument();
  });

  it('diagnoses need a saved result before they turn into actions', async () => {
    search = new URLSearchParams('tab=diagnoses');
    serve((term) => response(term));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);
    expect(await screen.findByText('احفظ النتيجة أولاً لإنشاء فوج أو برمجة مقابلة.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إنشاء فوج «صعوبات دراسية»' })).toBeDisabled();
  });

  it('diagnoses show their why line and turn into a group or an interview', async () => {
    search = new URLSearchParams('tab=diagnoses');
    serve((term) => response(term, { saved: { savedAt: '2026-12-02T10:00:00.000Z', stale: false } }));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);
    expect(await screen.findByRole('tab', { name: /التشخيصات/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('معدل الفصل 8.50 ✓ (معدل الفصل < 10)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'إنشاء فوج «صعوبات دراسية»' }));
    await waitFor(() => expect(posted('/analyses/term-analysis/groups')).toEqual({ term: 'T1', ruleId: 11 }));

    await user.click(screen.getByRole('button', { name: 'برمجة مقابلة لـ أحمد بن زهرة' }));
    await user.click(await screen.findByRole('button', { name: 'تأكيد البرمجة' }));
    await waitFor(() =>
      expect(posted('/analyses/term-analysis/interviews')).toMatchObject({ term: 'T1', ruleId: 11, studentId: 7 }),
    );
    expect(posted('/analyses/term-analysis/interviews').clientSubmissionId).toMatch(/^[0-9a-f-]{36}$/);

    await user.click(screen.getByRole('button', { name: 'فتح بطاقة متابعة لـ أحمد بن زهرة' }));
    await user.click(await screen.findByRole('button', { name: 'تأكيد الفتح' }));
    await waitFor(() =>
      expect(posted('/analyses/term-analysis/follow-ups')).toEqual({ term: 'T1', ruleId: 11, studentId: 7 }),
    );
  });

  it('shows the official report link when saved and year-over-year comparison when available', async () => {
    serve((term) =>
      response(term, {
        saved: { savedAt: '2026-12-02T10:00:00.000Z', stale: false },
        yearOverYear: {
          previousYearLabel: '2025/2026',
          savedAt: '2025-12-15T10:00:00.000Z',
          establishment: {
            currentAverage: 12.1,
            previousAverage: 11.4,
            averageDelta: 0.7,
            currentPassRate: 70,
            previousPassRate: 64,
            passRateDelta: 6,
          },
          levels: [
            {
              levelCode: '4AM',
              currentAverage: 12.1,
              previousAverage: 11.4,
              averageDelta: 0.7,
              currentPassRate: 70,
              previousPassRate: 64,
              passRateDelta: 6,
            },
          ],
        },
      }),
    );
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);
    const reportLink = await screen.findByRole('link', { name: 'طباعة التقرير الرسمي' });
    expect(reportLink).toHaveAttribute('href', expect.stringContaining('/documents/studio/term-analysis-report'));
    expect(screen.getByText('المقارنة مع السنة الماضية (2025/2026)')).toBeInTheDocument();
    expect(screen.getAllByText('+0.70').length).toBeGreaterThanOrEqual(1);
  });

  it('shows saved-copy history and diff with the previous save', async () => {
    serve((term) =>
      response(term, {
        saved: { savedAt: '2026-12-02T12:00:00.000Z', stale: false },
        history: [
          { id: 2, savedAt: '2026-12-02T12:00:00.000Z', average: 12.1, passRate: 70, headcount: 30, findingsCount: 2 },
          { id: 1, savedAt: '2026-12-01T10:00:00.000Z', average: 11.6, passRate: 65, headcount: 29, findingsCount: 1 },
        ],
        diffWithPrevious: {
          previousSavedAt: '2026-12-01T10:00:00.000Z',
          averageDelta: 0.5,
          passRateDelta: 5,
          headcountDelta: 1,
          findingsDelta: 1,
          addedFindings: 1,
          removedFindings: 0,
        },
      }),
    );
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);
    await user.click(await screen.findByRole('button', { name: /النسخ المحفوظة/ }));
    expect(await screen.findByText('سجل النسخ المحفوظة (2)')).toBeInTheDocument();
    expect(screen.getByText('المعدل +0.50')).toBeInTheDocument();
    expect(screen.getByText('التشخيصات: +1 / -0')).toBeInTheDocument();
  });

  it('filters by level, drills down from class to students, and searches students', async () => {
    serve((term) => {
      const base = result(term);
      return response(term, {
        result: {
          ...base,
          levels: [
            { levelCode: '4AM', ...stats({ average: 13.5, headcount: 25, withAverage: 25 }) },
            { levelCode: '3AM', ...stats({ average: 9.5, headcount: 20, withAverage: 20 }) },
          ],
          classes: [
            { classId: 1, code: '4AM1', levelCode: '4AM', streamCode: null, rankInLevel: 1, ...stats() },
            { classId: 2, code: '3AM1', levelCode: '3AM', streamCode: null, rankInLevel: 1, ...stats() },
          ],
          students: [
            ...base.students,
            {
              studentId: 8,
              nameAr: 'سارة علي',
              classId: 2,
              average: 14,
              source: 'IMPORTED',
              complete: true,
              computed: 14,
              mismatch: false,
              previousAverage: null,
              progress: null,
              ranks: { class: 1, level: 1, stream: null, school: 1 },
              marks: [],
            },
          ],
        },
      });
    });
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);

    const levelSelect = await screen.findByLabelText('تصفية حسب المستوى');
    await user.selectOptions(levelSelect, '4AM');
    expect(screen.getByText('معدل رابعة متوسط')).toBeInTheDocument();
    expect(screen.getByText('13.50')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: formatClassCodeAr('3AM1') })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: formatClassCodeAr('4AM1') }));
    expect(replace).toHaveBeenCalledWith('/analyses/term-analysis?tab=students', { scroll: false });
  });

  it('searches students and links to their profiles on the students tab', async () => {
    search = new URLSearchParams('tab=students');
    serve((term) => response(term));
    const user = userEvent.setup();
    render(<TermAnalysisPage />);
    await runAnalyze(user);

    const studentLink = await screen.findByRole('link', { name: 'أحمد بن زهرة' });
    expect(studentLink).toHaveAttribute('href', '/data/students/7');

    await user.type(screen.getByLabelText('بحث عن تلميذ'), 'غير موجود');
    expect(screen.queryByRole('link', { name: 'أحمد بن زهرة' })).not.toBeInTheDocument();
  });

  it('a load error is shown', async () => {
    mockApiFetch.mockRejectedValue(new Error('تعذر الاتصال'));
    render(<TermAnalysisPage />);
    expect(await screen.findByText('تعذر الاتصال')).toBeInTheDocument();
  });
});
