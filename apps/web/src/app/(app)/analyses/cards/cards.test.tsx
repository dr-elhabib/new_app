import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AnalysisCardDataset, CardSnapshotResponse } from '@oriachad/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StudentCardPage from './student/page';
import ClassCardPage from './class/page';
import LevelCardPage from './level/page';
import SubjectCardPage from './subject/page';
import SpecialtyCardPage from './specialty/page';
import EstablishmentCardPage from './establishment/page';

vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn(),
}));

const mockDataset: AnalysisCardDataset = {
  computedAt: '2026-11-18T10:00:00.000Z',
  students: {
    101: {
      label: 'محمد بن علي',
      parts: [
        {
          key: 'GRADES',
          titleAr: 'النتائج المدرسية',
          order: 1,
          data: {
            generalAverage: 15.2,
            subjects: [
              {
                subjectCode: 'MATH',
                nameAr: 'الرياضيات',
                marks: { T1: 15, T2: 16, T3: 14.5 },
                average: 15.17,
              },
            ],
          },
        },
      ],
    },
  },
  classes: {
    1: {
      label: '4AM1',
      parts: [
        {
          key: 'GRADES',
          titleAr: 'النتائج المدرسية',
          order: 1,
          data: {
            overallAverage: 12.5,
            totalStudents: 25,
            achieversCount: 20,
            subjects: [],
          },
        },
      ],
    },
  },
  levels: {
    4: {
      label: 'السنة الرابعة متوسط',
      parts: [
        {
          key: 'GRADES',
          titleAr: 'النتائج المدرسية',
          order: 1,
          data: {
            overallAverage: 12.1,
            totalStudents: 80,
            achieversCount: 60,
            subjects: [],
          },
        },
      ],
    },
  },
  subjects: {
    MATH: {
      label: 'الرياضيات',
      parts: [
        {
          key: 'GRADES',
          titleAr: 'النتائج المدرسية',
          order: 1,
          data: {
            subjectCode: 'MATH',
            nameAr: 'الرياضيات',
            classes: [],
          },
        },
      ],
    },
  },
  specialties: {},
  establishment: {
    label: 'المؤسسة',
    parts: [
      {
        key: 'GRADES',
        titleAr: 'النتائج المدرسية',
        order: 1,
        data: {
          overallAverage: 13.0,
          totalStudents: 300,
          achieversCount: 240,
          subjects: [],
        },
      },
    ],
  },
};

describe('Analysis card pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('student page renders student parts when snapshot exists', async () => {
    const { apiFetch } = await import('@/lib/api');
    vi.mocked(apiFetch).mockResolvedValueOnce({
      computedAt: mockDataset.computedAt,
      dataset: mockDataset,
    } as CardSnapshotResponse);

    render(<StudentCardPage />);

    expect(await screen.findByText('محمد بن علي')).toBeInTheDocument();
    expect(screen.getByText('15.2')).toBeInTheDocument();
    expect(screen.getByText('الرياضيات')).toBeInTheDocument();
  });

  it('renders "run the analysis" empty state when computedAt is null', async () => {
    const { apiFetch } = await import('@/lib/api');
    vi.mocked(apiFetch).mockResolvedValueOnce({
      computedAt: null,
      dataset: null,
    } as CardSnapshotResponse);

    render(<StudentCardPage />);

    expect(await screen.findByText(/لم يتم حساب/i)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /التحليل|حساب النتائج/i });
    expect(link).toHaveAttribute('href', expect.stringContaining('/analyses'));
  });

  it('specialty page shows empty state when specialties map is empty (non-secondary)', async () => {
    const { apiFetch } = await import('@/lib/api');
    vi.mocked(apiFetch).mockResolvedValueOnce({
      computedAt: mockDataset.computedAt,
      dataset: mockDataset,
    } as CardSnapshotResponse);

    render(<SpecialtyCardPage />);

    expect(await screen.findByRole('heading', { name: /لا توجد شعب مسجلة/i })).toBeInTheDocument();
  });

  it('establishment page renders establishment card parts', async () => {
    const { apiFetch } = await import('@/lib/api');
    vi.mocked(apiFetch).mockResolvedValueOnce({
      computedAt: mockDataset.computedAt,
      dataset: mockDataset,
    } as CardSnapshotResponse);

    render(<EstablishmentCardPage />);

    expect(await screen.findByText('المؤسسة')).toBeInTheDocument();
    expect(screen.getByText('13')).toBeInTheDocument();
    expect(screen.getByText('300')).toBeInTheDocument();
  });
});
