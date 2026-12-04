import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  calculatePreOrientation,
  type PreOrientationInput,
  type PreOrientationReadinessItem,
  type PreOrientationWorkspaceResponse,
} from '@oriachad/shared';
import PreOrientationPage from './page';

const search = new URLSearchParams('');
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/orientation/pre',
  useSearchParams: () => search,
}));

const service = vi.hoisted(() => ({
  getWorkspace: vi.fn(),
  saveSettings: vi.fn(),
  generate: vi.fn(),
  upsertOverride: vi.fn(),
  deleteOverride: vi.fn(),
  finalize: vi.fn(),
  reopen: vi.fn(),
  acceptGroup: vi.fn(),
  planInterview: vi.fn(),
  downloadMinutes: vi.fn(),
}));
vi.mock('@/services/pre-orientation.service', () => ({ preOrientationService: service }));

const ST = 1;
const L = 2;

/** Two 4AM students who both wish ST then L; ST has a single seat. */
function inputs(): PreOrientationInput {
  const student = (id: number, nameAr: string, math: number, avg: number) => ({
    id,
    nameAr,
    classId: 10,
    classCode: '4AM1',
    levelCode: '4AM',
    sourceStreamCode: null,
    birthDate: '2011-04-01',
    repeatCount: 0,
    marks: { T1: { MATH: math } },
    storedAverages: { T1: { value: avg, source: 'IMPORTED' as const } },
    wishes: [
      { rank: 1, optionId: ST },
      { rank: 2, optionId: L },
    ],
  });
  return {
    station: 'T1',
    schoolYearStartYear: 2026,
    subjectNamesAr: { MATH: 'الرياضيات' },
    curriculum: { '4AM|': [{ code: 'MATH', coefficient: 1 }] },
    options: [
      { id: ST, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك علوم وتكنولوجيا', orderIndex: 1 },
      { id: L, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك آداب', orderIndex: 2 },
    ],
    profiles: [
      { optionId: ST, defaultThreshold: 10, subjects: [{ subjectCode: 'MATH', coefficient: 1 }] },
      { optionId: L, defaultThreshold: 10, subjects: [{ subjectCode: 'MATH', coefficient: 1 }] },
    ],
    settings: {
      levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 20, maxRepeats: 3 } },
      targetStreams: {
        [String(ST)]: { classes: 1, maxPerClass: 1, reservedSeats: 0 },
        [String(L)]: { classes: 1, maxPerClass: 30, reservedSeats: 0 },
      },
      enabledUnofferedOptionIds: [],
    },
    students: [student(101, 'أمين بلقاسم', 15, 14), student(102, 'سارة بوزيد', 12, 11)],
    overrides: [],
    rules: [],
  };
}

const okReadiness: PreOrientationReadinessItem[] = [
  { code: 'NO_ENROLLMENTS', level: 'OK', messageAr: 'x' },
  { code: 'MISSING_PROFILES', level: 'OK', messageAr: 'x' },
];

function workspace(over: Partial<PreOrientationWorkspaceResponse> = {}, withDraft = false): PreOrientationWorkspaceResponse {
  const inp = inputs();
  return {
    station: 'T1',
    readiness: okReadiness,
    settings: { body: inp.settings, version: 1, updatedAt: '2026-12-01T10:00:00.000Z' },
    settingsScope: {
      levels: [{ key: '4AM|', levelCode: '4AM', sourceStreamCode: null }],
      streamOptions: [
        { id: ST, nameAr: 'جذع مشترك علوم وتكنولوجيا', levelCode: '4AM', sourceStreamCode: null },
        { id: L, nameAr: 'جذع مشترك آداب', levelCode: '4AM', sourceStreamCode: null },
      ],
    },
    draft: withDraft
      ? {
          id: 7,
          status: 'DRAFT',
          version: 1,
          inputsVersion: '2026-12-01T10:00:00.000Z',
          generatedAt: '2026-12-01T10:00:00.000Z',
          finalizedAt: null,
          stale: false,
          lastFinalizedAt: null,
          inputs: inp,
          result: calculatePreOrientation(inp),
        }
      : null,
    overrides: [],
    rules: [],
    diffFromF1: null,
    ...over,
  };
}

describe('pre-orientation workspace page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows readiness on open and disables «توليد» while a check blocks (no auto-run)', async () => {
    service.getWorkspace.mockResolvedValue(
      workspace({ readiness: [{ code: 'MISSING_PROFILES', level: 'BLOCKING', count: 1, messageAr: 'x', detailAr: ['جذع مشترك آداب'] }] }),
    );
    render(<PreOrientationPage />);
    expect(await screen.findByText(/شعب دون ملمح مضبوط/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'توليد' })).toBeDisabled();
    expect(service.getWorkspace).toHaveBeenCalledWith('T1');
    expect(service.generate).not.toHaveBeenCalled();
  });

  it('generates on «توليد» and shows the proposals, the distribution and the diagnoses', async () => {
    const user = userEvent.setup();
    service.getWorkspace.mockResolvedValue(workspace());
    service.generate.mockResolvedValue(workspace({}, true));
    render(<PreOrientationPage />);

    await user.click(await screen.findByRole('button', { name: 'توليد' }));
    expect(service.generate).toHaveBeenCalledWith({ station: 'T1', force: false, version: undefined });

    const proposals = await screen.findByRole('table', { name: 'اقتراح كل تلميذ' });
    expect(within(proposals).getByText(/أمين بلقاسم/)).toBeInTheDocument();
    const why = calculatePreOrientation(inputs()).students[0]!.proposalWhyAr;
    expect(within(proposals).getByText(why)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'التوزيع' }));
    expect(screen.getByRole('table', { name: 'توزيع كل تلميذ' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'جذع مشترك علوم وتكنولوجيا' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /التشخيصات/ }));
    expect(screen.getByText('لا توجد تشخيصات.')).toBeInTheDocument();
  });

  it('recomputes «ماذا لو» in the browser and calls the API only on «تطبيق»', async () => {
    const user = userEvent.setup();
    service.getWorkspace.mockResolvedValue(workspace({}, true));
    service.saveSettings.mockResolvedValue(workspace().settings);
    render(<PreOrientationPage />);

    await user.click(await screen.findByRole('button', { name: /ماذا لو/ }));
    const line = await screen.findByTestId(`whatif-${ST}`);
    expect(line).toHaveTextContent('الموجّهون 1 ← 1');

    const dialog = screen.getByRole('dialog');
    const classes = within(dialog).getAllByLabelText('الأقسام')[0]!;
    await user.clear(classes);
    await user.type(classes, '2');
    expect(line).toHaveTextContent('الموجّهون 1 ← 2');
    expect(service.saveSettings).not.toHaveBeenCalled();
    expect(service.generate).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'تطبيق' }));
    await waitFor(() => expect(service.saveSettings).toHaveBeenCalledTimes(1));
    const sent = service.saveSettings.mock.calls[0]![0];
    expect(sent.version).toBe(1);
    expect(sent.body.targetStreams[String(ST)]).toMatchObject({ classes: 2 });
    expect(sent.body.levelStreamRules['4AM|']).toMatchObject({ admissionAverage: 10 });
  });

  it('warns when the draft is stale and when it was reopened after a finalize', async () => {
    const ws = workspace({}, true);
    service.getWorkspace.mockResolvedValue({
      ...ws,
      draft: { ...ws.draft!, stale: true, lastFinalizedAt: '2026-12-02T09:00:00.000Z' },
    });
    render(<PreOrientationPage />);
    expect(await screen.findByText(/تغيّرت البيانات/)).toBeInTheDocument();
    expect(screen.getByText(/أُعيد فتح المسودة/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إعادة التوليد' })).toBeEnabled();
  });

  it('saves an override with its required reason and recomputes the result', async () => {
    const user = userEvent.setup();
    service.getWorkspace.mockResolvedValue(workspace({}, true));
    service.upsertOverride.mockResolvedValue({
      draftVersion: 2,
      overrides: [{ id: 5, studentId: 102, phase: 'STATUS', optionId: null, reasonAr: 'قرار المجلس' }],
    });
    render(<PreOrientationPage />);

    const proposals = await screen.findByRole('table', { name: 'اقتراح كل تلميذ' });
    const row = within(proposals).getByText(/سارة بوزيد/).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'تعديل' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'نوع التعديل' }), 'STATUS');
    expect(within(dialog).queryByRole('combobox', { name: 'الشعبة أو الخيار' })).not.toBeInTheDocument();
    const save = within(dialog).getByRole('button', { name: 'حفظ التعديل' });
    expect(save).toBeDisabled();
    await user.type(within(dialog).getByLabelText('السبب (إلزامي)'), 'قرار المجلس');
    await user.click(save);

    await waitFor(() =>
      expect(service.upsertOverride).toHaveBeenCalledWith({
        studentId: 102,
        phase: 'STATUS',
        optionId: null,
        reasonAr: 'قرار المجلس',
        station: 'T1',
        version: 1,
      }),
    );
    expect(await screen.findByText('الحالة: قرار المجلس')).toBeInTheDocument();
  });

  it('offers group and interview actions only once the station is finalized', async () => {
    const user = userEvent.setup();
    const inp: PreOrientationInput = {
      ...inputs(),
      rules: [
        {
          id: 9,
          target: 'STUDENT',
          combine: 'AND',
          conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 12, inclusive: false } }],
          proposeGroup: true,
          diagnosis: { id: 4, version: 1, titleAr: 'تعثر دراسي', categoryAr: 'دراسي', supports: [], supportStudents: [], supportCounselors: [], requiredProcedures: [], directionSheds: [] },
        },
      ],
    };
    const ws = workspace({}, true);
    const draft = { ...ws.draft!, inputs: inp, result: calculatePreOrientation(inp) };
    expect(draft.result.proposedGroups).toHaveLength(1);

    service.getWorkspace.mockResolvedValueOnce({ ...ws, draft });
    const { unmount } = render(<PreOrientationPage />);
    await user.click(await screen.findByRole('tab', { name: /التشخيصات/ }));
    expect(screen.getByText('إنشاء الأفواج وبرمجة المقابلات متاحان بعد اعتماد النتيجة.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إنشاء الفوج' })).not.toBeInTheDocument();
    unmount();

    service.getWorkspace.mockResolvedValueOnce({ ...ws, draft: { ...draft, status: 'FINAL', finalizedAt: '2026-12-04T10:00:00.000Z' } });
    service.acceptGroup.mockResolvedValue({ id: 3, nameAr: 'تعثر دراسي' });
    service.planInterview.mockResolvedValue({ id: 11 });
    render(<PreOrientationPage />);
    await user.click(await screen.findByRole('tab', { name: /التشخيصات/ }));
    await user.click(screen.getByRole('button', { name: 'إنشاء الفوج' }));
    await waitFor(() => expect(service.acceptGroup).toHaveBeenCalledWith({ station: 'T1', ruleId: 9 }));
    expect(await screen.findByText('تم إنشاء الفوج «تعثر دراسي».')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'برمجة مقابلة' }));
    await waitFor(() =>
      expect(service.planInterview).toHaveBeenCalledWith(expect.objectContaining({ station: 'T1', ruleId: 9, studentId: 102 })),
    );
  });
});
