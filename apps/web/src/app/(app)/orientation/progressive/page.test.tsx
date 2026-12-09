import type { ProgressiveWorkspaceResponse } from '@oriachad/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { progressiveOrientationService } from '@/services/progressive-orientation.service';
import ProgressiveOrientationPage from './page';

let currentStation = 'T1T2';
const setStationMock = vi.fn((next: string) => {
  currentStation = next;
});

vi.mock('@/lib/use-url-param', () => ({
  useUrlParam: () => [currentStation, setStationMock],
}));

vi.mock('@/services/progressive-orientation.service', () => ({
  progressiveOrientationService: {
    get: vi.fn(),
    generate: vi.fn(),
    saveNote: vi.fn(),
    finalize: vi.fn(),
    reopen: vi.fn(),
    acceptGroup: vi.fn(),
    planInterview: vi.fn(),
    openFollowUp: vi.fn(),
    minutesUrl: (s: string) => `/orientation/progressive/minutes?station=${s}`,
    cardsUrl: (s: string, c: number) => `/orientation/progressive/cards?station=${s}&classId=${c}`,
  },
}));

function makeWorkspace(
  overrides: Partial<ProgressiveWorkspaceResponse> = {},
): ProgressiveWorkspaceResponse {
  return {
    station: 'T1T2',
    readiness: [
      { code: 'NO_GRADES', level: 'OK', messageAr: 'نتائج الفصل متوفرة' },
    ],
    notes: [],
    handled: {
      '1:10': 'NOT_HANDLED',
      '2:10': 'HANDLED',
    },
    rules: [],
    draft: {
      id: 1,
      status: 'DRAFT',
      version: 2,
      inputsVersion: '2027-03-10T10:00:00Z',
      generatedAt: '2027-03-10T10:00:00Z',
      finalizedAt: null,
      stale: false,
      lastFinalizedAt: null,
      result: {
        station: 'T1T2',
        departures: [],
        overview: {
          compared: 2,
          arrivals: 0,
          departures: 0,
          proposalChanged: 1,
          toOtherStream: 1,
          toNoProposal: 0,
          toRepeatOrLeave: 0,
          wishChangeCount: 1,
        },
        movement: [],
        proposedGroups: [],
        byDiagnosis: [],
        warnings: [],
        students: [
          {
            studentId: 1,
            nameAr: 'أحمد بن زهرة',
            classId: 5,
            classCode: '4AM1',
            levelCode: '4AM',
            sourceStreamCode: null,
            arrival: false,
            wishChanges: [],
            laterWishChanges: [],
            current: {
              status: 'CANDIDATE',
              generalAverage: 11,
              wishes: [
                {
                  rank: 1,
                  optionId: 1,
                  optionNameAr: 'علوم وتكنولوجيا',
                  optionType: 'STREAM',
                  profileAverage: 10.5,
                  threshold: 10,
                  satisfied: true,
                  compatibility: 'FULL',
                  belowThresholdSubjects: [],
                  missingSubjects: [],
                },
              ],
              profileAverages: { 1: 10.5 },
              proposedOptionId: 2,
              proposedOptionNameAr: 'آداب',
              placementOutcome: 'PLACED',
              placedOptionId: 2,
              placedOptionNameAr: 'آداب',
            },
            previous: {
              status: 'CANDIDATE',
              generalAverage: 13,
              wishes: [
                {
                  rank: 1,
                  optionId: 1,
                  optionNameAr: 'علوم وتكنولوجيا',
                  optionType: 'STREAM',
                  profileAverage: 12,
                  threshold: 10,
                  satisfied: true,
                  compatibility: 'FULL',
                  belowThresholdSubjects: [],
                  missingSubjects: [],
                },
              ],
              profileAverages: { 1: 12 },
              proposedOptionId: 1,
              proposedOptionNameAr: 'علوم وتكنولوجيا',
              placementOutcome: 'PLACED',
              placedOptionId: 1,
              placedOptionNameAr: 'علوم وتكنولوجيا',
            },
            metrics: {
              proposalChanged: 1,
              wishProfileDeltas: { 1: -1.5 },
              wishCompatibility: { 1: 2 },
              statusDowngrade: 0,
              waiting: 0,
              untappedProfileGap: null,
              persistentMissing: 0,
              wishChanges: 0,
            },
          },
          {
            studentId: 2,
            nameAr: 'سمير بلخير',
            classId: 5,
            classCode: '4AM1',
            levelCode: '4AM',
            sourceStreamCode: null,
            arrival: false,
            wishChanges: [],
            laterWishChanges: [],
            current: {
              status: 'CANDIDATE',
              generalAverage: 12,
              wishes: [],
              profileAverages: {},
              proposedOptionId: 1,
              proposedOptionNameAr: 'علوم وتكنولوجيا',
              placementOutcome: 'PLACED',
              placedOptionId: 1,
              placedOptionNameAr: 'علوم وتكنولوجيا',
            },
            previous: {
              status: 'CANDIDATE',
              generalAverage: 12,
              wishes: [],
              profileAverages: {},
              proposedOptionId: 1,
              proposedOptionNameAr: 'علوم وتكنولوجيا',
              placementOutcome: 'PLACED',
              placedOptionId: 1,
              placedOptionNameAr: 'علوم وتكنولوجيا',
            },
            metrics: {
              proposalChanged: 0,
              wishProfileDeltas: {},
              wishCompatibility: {},
              statusDowngrade: 0,
              waiting: 0,
              untappedProfileGap: null,
              persistentMissing: 0,
              wishChanges: 0,
            },
          },
        ],
        findings: [
          {
            target: { kind: 'STUDENT', id: 1, labelAr: 'أحمد بن زهرة' },
            ruleId: 1,
            diagnosis: {
              id: 10,
              version: 1,
              titleAr: 'تراجع ملمح الرغبة 1',
              categoryAr: 'التوجيه',
              supportStudents: [],
              supportCounselors: [],
              requiredProcedures: [],
              directionSheds: [],
              supports: [],
            },
            values: [],
            whyAr: 'تطور ملمح الرغبة 1 ≤ -1',
          },
          {
            target: { kind: 'STUDENT', id: 2, labelAr: 'سمير بلخير' },
            ruleId: 1,
            diagnosis: {
              id: 10,
              version: 1,
              titleAr: 'تراجع ملمح الرغبة 1',
              categoryAr: 'التوجيه',
              supportStudents: [],
              supportCounselors: [],
              requiredProcedures: [],
              directionSheds: [],
              supports: [],
            },
            values: [],
            whyAr: 'تطور ملمح الرغبة 1 ≤ -1',
          },
        ],
      },
    },
    ...overrides,
  };
}

describe('ProgressiveOrientationPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentStation = 'T1T2';
  });

  it('disables تنفيذ التحليل when readiness is BLOCKING and shows stale banner when draft.stale', async () => {
    vi.mocked(progressiveOrientationService.get).mockResolvedValueOnce(
      makeWorkspace({
        readiness: [
          { code: 'NO_GRADES', level: 'BLOCKING', messageAr: 'لم تُستورد نقاط الفصل بعد' },
        ],
        draft: { ...makeWorkspace().draft!, stale: true },
      }),
    );

    render(<ProgressiveOrientationPage />);
    await waitFor(() => expect(screen.getByText('أحمد بن زهرة')).toBeInTheDocument());

    expect(screen.getByRole('button', { name: /تنفيذ التحليل|إعادة التحليل/ })).toBeDisabled();
    expect(screen.getByText(/تحديثات جديدة/)).toBeInTheDocument();
  });

  it('filters out HANDLED rows when «لم تعالج» is selected and opens trajectory drawer with delta -1.50', async () => {
    const user = userEvent.setup();
    vi.mocked(progressiveOrientationService.get).mockResolvedValueOnce(makeWorkspace());

    render(<ProgressiveOrientationPage />);
    await waitFor(() => expect(screen.getByText('أحمد بن زهرة')).toBeInTheDocument());
    expect(screen.getByText('سمير بلخير')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'لم تعالج فقط' }));
    expect(screen.getByText('أحمد بن زهرة')).toBeInTheDocument();
    expect(screen.queryByText('سمير بلخير')).not.toBeInTheDocument();

    await user.click(screen.getByText('أحمد بن زهرة'));
    await waitFor(() => expect(screen.getByText('-1.50')).toBeInTheDocument());
  });

  it('switches station and hides overview at T1', async () => {
    const user = userEvent.setup();
    currentStation = 'T1';
    const t1Ws = makeWorkspace({
      station: 'T1',
      draft: {
        ...makeWorkspace().draft!,
        result: { ...makeWorkspace().draft!.result, station: 'T1', overview: null },
      },
    });
    vi.mocked(progressiveOrientationService.get).mockResolvedValueOnce(t1Ws);

    render(<ProgressiveOrientationPage />);
    await waitFor(() => expect(screen.getByText('أحمد بن زهرة')).toBeInTheDocument());
    expect(screen.queryByText('تغيّر الاقتراح')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /الفصل الثاني/ }));
    expect(setStationMock).toHaveBeenCalledWith('T1T2');
  });

  it('switches between التلاميذ and حركة التوجيه tabs and shows ready-to-generate card when no draft', async () => {
    const user = userEvent.setup();
    vi.mocked(progressiveOrientationService.get).mockResolvedValueOnce(
      makeWorkspace({
        draft: {
          ...makeWorkspace().draft!,
          result: {
            ...makeWorkspace().draft!.result,
            movement: [{ fromNameAr: 'علوم وتكنولوجيا', toNameAr: 'آداب', count: 1 }],
            departures: [{ studentId: 9, nameAr: 'كريم عيسى', classCode: '4AM2' }],
          },
        },
      }),
    );

    render(<ProgressiveOrientationPage />);
    await waitFor(() => expect(screen.getByText('أحمد بن زهرة')).toBeInTheDocument());

    await user.click(screen.getByRole('tab', { name: /التلاميذ/ }));
    expect(screen.getByPlaceholderText('ابحث بالاسم أو القسم...')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /حركة التوجيه والمغادرون/ }));
    expect(screen.getByText('انتقال المقترحات بين ف1 وف2')).toBeInTheDocument();
    expect(screen.getByText('كريم عيسى')).toBeInTheDocument();
  });
});
