import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClassDetail, ProfessorRow } from '@oriachad/shared';
import { ClassHeadTeacherDialog } from './ClassHeadTeacherDialog';

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const mockProfessors: ProfessorRow[] = [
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
  {
    id: 11,
    fullName: 'سارة منصوري',
    subjectCode: 'ARAB',
    subjectNameAr: 'اللغة العربية',
    phone: null,
    email: null,
    isActive: true,
    isCoordinator: false,
    freeSlots: [],
    classCodes: [],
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
  headTeacher: { id: 10, fullName: 'أحمد بن علي' },
  presidentStudent: null,
  headcount: 2,
  boys: 2,
  girls: 0,
  repeaters: 0,
  breakSlots: [],
  professors: [{ id: 10, fullName: 'أحمد بن علي', subjectCode: 'MATH' }],
};

describe('ClassHeadTeacherDialog', () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
  });

  it('loads active professors, allows selecting one, and saves via PATCH /classes/:id', async () => {
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    mockApiFetch.mockResolvedValueOnce({ items: mockProfessors, total: 2 });
    mockApiFetch.mockResolvedValueOnce(mockUpdatedClass);

    render(
      <ClassHeadTeacherDialog
        open={true}
        onOpenChange={onOpenChange}
        classId={1}
        classCode="2AS-LP1"
        currentHeadTeacher={null}
        classProfessorIds={[10]}
        onSuccess={onSuccess}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('أحمد بن علي')).toBeInTheDocument();
      expect(screen.getByText('يدرّس القسم')).toBeInTheDocument();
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
      expect(onSuccess).toHaveBeenCalledWith(mockUpdatedClass);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it('shows empty state with link to /data/professors when no professors exist', async () => {
    mockApiFetch.mockResolvedValueOnce({ items: [], total: 0 });

    render(
      <ClassHeadTeacherDialog
        open={true}
        onOpenChange={vi.fn()}
        classId={1}
        classCode="2AS-LP1"
        currentHeadTeacher={null}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /الانتقال إلى صفحة الأساتذة/i })).toHaveAttribute(
        'href',
        '/data/professors',
      );
    });
  });
});
