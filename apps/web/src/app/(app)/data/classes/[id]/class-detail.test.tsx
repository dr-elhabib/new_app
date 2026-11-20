import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

const mockClassData = {
  id: 1,
  establishmentId: 1,
  schoolYearId: 1,
  code: '2AS-LP1',
  level: '2AS',
  stream: 'LP',
  levelId: 8,
  levelNameAr: 'ثانية ثانوي',
  specialtyId: 2,
  specialtyNameAr: 'آداب وفلسفة',
  headTeacherProfessorId: null,
  headTeacher: null,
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
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

describe('ClassDetailPage ([id])', () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
  });

  it('renders class overview, 4 KPI stats tiles, head teacher status, and break slot grid', async () => {
    mockApiFetch.mockResolvedValueOnce(mockClassData);

    render(<ClassDetailPage params={{ id: '1' } as unknown as Promise<{ id: string }>} />);

    // Wait for class details to load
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
    expect(screen.getByRole('link', { name: /تعيين \/ استيراد الأساتذة/i })).toHaveAttribute(
      'href',
      '/data/professors',
    );

    // Break slots header and action buttons
    expect(screen.getByText('فترات الراحة الأسبوعية للقسم')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /حفظ فترات الراحة/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /مسح الكل/i })).toBeInTheDocument();
    expect(screen.getByText('4 فترات راحة محددة')).toBeInTheDocument();

    // Table elements
    expect(screen.getByText('الأحد')).toBeInTheDocument();
    expect(screen.getByText('الإثنين')).toBeInTheDocument();
    expect(screen.getByText('الثلاثاء')).toBeInTheDocument();
    expect(screen.getByText('الأربعاء')).toBeInTheDocument();
    expect(screen.getByText('الخميس')).toBeInTheDocument();

    // Daily count badges
    expect(screen.getAllByText('1 راحة')).toHaveLength(2);
    expect(screen.getByText('2 راحة')).toBeInTheDocument();
  });

  it('clears all slots when "مسح الكل" is clicked', async () => {
    mockApiFetch.mockResolvedValueOnce(mockClassData);

    render(<ClassDetailPage params={{ id: '1' } as unknown as Promise<{ id: string }>} />);

    await waitFor(() => {
      expect(screen.getByText('4 فترات راحة محددة')).toBeInTheDocument();
    });

    const clearBtn = screen.getByRole('button', { name: /مسح الكل/i });
    fireEvent.click(clearBtn);

    expect(screen.getByText('0 فترات راحة محددة')).toBeInTheDocument();
  });

  it('saves break slots when "حفظ فترات الراحة" is clicked', async () => {
    mockApiFetch.mockResolvedValueOnce(mockClassData);
    mockApiFetch.mockResolvedValueOnce({
      ...mockClassData,
      breakSlots: [{ day: 0, period: 1 }],
    });

    render(<ClassDetailPage params={{ id: '1' } as unknown as Promise<{ id: string }>} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /حفظ فترات الراحة/i })).toBeInTheDocument();
    });

    const saveBtn = screen.getByRole('button', { name: /حفظ فترات الراحة/i });
    fireEvent.click(saveBtn);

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
    });
  });
});
