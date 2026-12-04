import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClassDetail } from '@oriachad/shared';
import ClassDetailPage from './page';

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/data/classes/1',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const mockClassData: ClassDetail = {
  id: 1,
  code: '2AS-LP1',
  level: '2AS',
  stream: 'LP',
  levelId: 8,
  levelNameAr: 'ثانية ثانوي',
  streamId: 2,
  streamNameAr: 'آداب وفلسفة',
  specialtyId: null,
  specialtyNameAr: null,
  pendingSpecialty: null,
  headTeacher: null,
  presidentStudent: null,
  headcount: 2,
  boys: 2,
  girls: 0,
  repeaters: 0,
  breakSlots: [
    { day: 0, period: 7 },
    { day: 1, period: 4 },
    { day: 1, period: 6 },
    { day: 2, period: 3 },
  ],
  professors: [],
};

describe('ClassDetailPage ([id])', () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
  });

  it('renders class overview, 4 KPI stats tiles, head teacher status, and keeps break slots in a dialog', async () => {
    mockApiFetch.mockResolvedValueOnce(mockClassData);

    render(<ClassDetailPage params={{ id: '1' } as unknown as Promise<{ id: string }>} />);

    await waitFor(() => {
      expect(screen.getByText('2AS-LP1')).toBeInTheDocument();
    });

    expect(screen.getByText('ثانية ثانوي')).toBeInTheDocument();
    expect(screen.getByText('آداب وفلسفة')).toBeInTheDocument();

    // 4 KPI Stats
    expect(screen.getByText('إجمالي التلاميذ')).toBeInTheDocument();
    expect(screen.getByText('ذكور')).toBeInTheDocument();
    expect(screen.getByText('إناث')).toBeInTheDocument();
    expect(screen.getByText('معيدين')).toBeInTheDocument();

    // Head teacher section
    expect(screen.getByText(/الأستاذ الرئيسي المنسق:/i)).toBeInTheDocument();
    expect(screen.getByText('لم يتم تعيين أستاذ رئيسي بعد')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /تعيين \/ استيراد الأساتذة/i }),
    ).toBeInTheDocument();

    // Inline break slots editor is not rendered on the page
    expect(screen.queryByText('فترات الراحة الأسبوعية للقسم')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /فترات الراحة \(4\)/i })).toBeInTheDocument();
  });

  it('opens the break slots dialog and saves changes', async () => {
    mockApiFetch.mockResolvedValueOnce(mockClassData);
    mockApiFetch.mockResolvedValueOnce({
      ...mockClassData,
      breakSlots: [],
    });

    render(<ClassDetailPage params={{ id: '1' } as unknown as Promise<{ id: string }>} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /فترات الراحة \(4\)/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /فترات الراحة \(4\)/i }));

    expect(screen.getByText('فترات الراحة الأسبوعية للقسم')).toBeInTheDocument();
    expect(screen.getByText('4 فترات راحة محددة')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /مسح الكل/i }));
    expect(screen.getByText('0 فترات راحة محددة')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /حفظ فترات الراحة/i }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/classes/1',
        expect.objectContaining({
          method: 'PATCH',
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByText('تم حفظ فترات الراحة الأسبوعية للقسم بنجاح.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /فترات الراحة \(0\)/i })).toBeInTheDocument();
    });
  });

  it('opens the head teacher dialog and assigns a professor', async () => {
    mockApiFetch
      .mockResolvedValueOnce(mockClassData)
      .mockResolvedValueOnce({
        items: [
          {
            id: 10,
            fullName: 'أحمد بن علي',
            subjectCode: 'MATH',
            subjectNameAr: 'الرياضيات',
            phone: null,
            email: null,
            isActive: true,
            isCoordinator: false,
            freeSlots: [],
            classCodes: ['2AS-LP1'],
          },
        ],
        total: 1,
      })
      .mockResolvedValueOnce({
        ...mockClassData,
        headTeacher: { id: 10, fullName: 'أحمد بن علي' },
      });

    render(<ClassDetailPage params={{ id: '1' } as unknown as Promise<{ id: string }>} />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /تعيين \/ استيراد الأساتذة/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /تعيين \/ استيراد الأساتذة/i }));

    await waitFor(() => {
      expect(screen.getByText('تعيين الأستاذ الرئيسي المنسق')).toBeInTheDocument();
      expect(screen.getByText('أحمد بن علي')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('radio', { name: /أحمد بن علي/i }));
    fireEvent.click(screen.getByRole('button', { name: /حفظ التعيين/i }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/classes/1',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ headTeacherProfessorId: 10 }),
        }),
      );
      expect(
        screen.getByText('تم تعيين أحمد بن علي أستاذًا رئيسيًا للقسم.'),
      ).toBeInTheDocument();
    });
  });
});
