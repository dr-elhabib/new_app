import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClassDetail } from '@oriachad/shared';
import { ClassPresidentDialog } from './ClassPresidentDialog';

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockStudents = [
  {
    id: 21,
    fullName: 'ياسمين بن يوسف',
    birthDate: '2009-05-12',
    sex: 'F',
    status: 'ACTIVE',
  },
  {
    id: 22,
    fullName: 'أمين قادري',
    birthDate: '2009-03-04',
    sex: 'M',
    status: 'ACTIVE',
  },
];

const mockUpdatedClass: ClassDetail = {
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
  presidentStudent: { id: 21, fullName: 'ياسمين بن يوسف' },
  headcount: 2,
  boys: 1,
  girls: 1,
  repeaters: 0,
  breakSlots: [],
  professors: [],
};

describe('ClassPresidentDialog', () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
  });

  it('loads class students, allows selecting one, and saves via PATCH /classes/:id', async () => {
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    mockApiFetch.mockResolvedValueOnce({ items: mockStudents, total: 2 });
    mockApiFetch.mockResolvedValueOnce(mockUpdatedClass);

    render(
      <ClassPresidentDialog
        open={true}
        onOpenChange={onOpenChange}
        classId={1}
        classCode="2AS-LP1"
        currentPresident={null}
        onSuccess={onSuccess}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('ياسمين بن يوسف')).toBeInTheDocument();
      expect(screen.getByText('أمين قادري')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('radio', { name: /ياسمين بن يوسف/i }));
    fireEvent.click(screen.getByRole('button', { name: /حفظ التعيين/i }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/classes/1',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ presidentStudentId: 21 }),
        }),
      );
      expect(onSuccess).toHaveBeenCalledWith(mockUpdatedClass);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});
