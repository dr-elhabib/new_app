import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClassDetail } from '@oriachad/shared';
import { ClassBreakSlotsDialog } from './ClassBreakSlotsDialog';

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockClassDetail: ClassDetail = {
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

describe('ClassBreakSlotsDialog', () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
  });

  it('renders initial break slots, clears all on click, and saves via PATCH', async () => {
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    mockApiFetch.mockResolvedValueOnce({
      ...mockClassDetail,
      breakSlots: [],
    });

    render(
      <ClassBreakSlotsDialog
        open={true}
        onOpenChange={onOpenChange}
        classId={1}
        classCode="2AS-LP1"
        initialBreakSlots={mockClassDetail.breakSlots}
        onSuccess={onSuccess}
      />,
    );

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
          body: JSON.stringify({ breakSlots: [] }),
        }),
      );
    });

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it('lazily fetches class break slots when initialBreakSlots is not provided', async () => {
    mockApiFetch.mockResolvedValueOnce(mockClassDetail);

    render(
      <ClassBreakSlotsDialog
        open={true}
        onOpenChange={vi.fn()}
        classId={1}
        classCode="2AS-LP1"
      />,
    );

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/classes/1');
      expect(screen.getByText('4 فترات راحة محددة')).toBeInTheDocument();
    });
  });
});
