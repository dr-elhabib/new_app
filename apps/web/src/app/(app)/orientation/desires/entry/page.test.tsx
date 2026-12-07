import type { ClassDesiresResponse, ClassRow } from '@oriachad/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { classesService } from '@/services/classes.service';
import { desiresService } from '@/services/desires.service';
import DesiresEntryPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/orientation/desires/entry',
  useSearchParams: () => new URLSearchParams('classId=5'),
}));

vi.mock('@/lib/session', () => ({
  useSession: () => ({ session: { user: { schoolType: 'MIDDLE' } } }),
}));

vi.mock('@/services/classes.service', () => ({
  classesService: {
    list: vi.fn(),
  },
}));

vi.mock('@/services/desires.service', () => ({
  desiresService: {
    getClassDesires: vi.fn(),
    saveClassDesires: vi.fn(),
    toggleUnofferedOption: vi.fn(),
    downloadTemplate: vi.fn(),
    getDesireHistory: vi.fn(),
  },
}));

const classRow: ClassRow = {
  id: 5,
  code: '4AM1',
  level: '4AM',
  stream: null,
  levelId: 4,
  levelNameAr: 'الرابعة متوسط',
  streamId: null,
  streamNameAr: null,
  specialtyId: null,
  specialtyNameAr: null,
  pendingSpecialty: null,
  headcount: 2,
  repeaters: 0,
  girls: 1,
  boys: 1,
};

const classDesires: ClassDesiresResponse = {
  classId: 5,
  classCode: '4AM1',
  levelCode: '4AM',
  sourceStreamCode: null,
  allowedOptions: [
    {
      id: 1,
      levelCode: '4AM',
      sourceStreamCode: null,
      type: 'STREAM',
      targetStreamId: 1,
      targetSpecialtyId: null,
      nameAr: 'علوم وتكنولوجيا',
      orderIndex: 1,
    },
    {
      id: 2,
      levelCode: '4AM',
      sourceStreamCode: null,
      type: 'STREAM',
      targetStreamId: 2,
      targetSpecialtyId: null,
      nameAr: 'آداب',
      orderIndex: 2,
    },
  ],
  unofferedOptions: [],
  completeness: { filled: 1, total: 2, missingStudents: [{ studentId: 102, studentNameAr: 'سارة' }] },
  students: [
    {
      studentId: 101,
      studentNameAr: 'أحمد',
      classId: 5,
      classCode: '4AM1',
      levelCode: '4AM',
      sourceStreamCode: null,
      wishes: [{ rank: 1, optionId: 1, optionNameAr: 'علوم وتكنولوجيا', optionType: 'STREAM' }],
    },
    {
      studentId: 102,
      studentNameAr: 'سارة',
      classId: 5,
      classCode: '4AM1',
      levelCode: '4AM',
      sourceStreamCode: null,
      wishes: [],
    },
  ],
};

describe('DesiresEntryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(classesService.list).mockResolvedValue([classRow]);
    vi.mocked(desiresService.getClassDesires).mockResolvedValue(classDesires);
    vi.mocked(desiresService.saveClassDesires).mockResolvedValue(classDesires);
    vi.mocked(desiresService.getDesireHistory).mockResolvedValue([]);
  });

  it('shows the reason field only for students who already have wishes and sends source ENTRY with reasonAr on save', async () => {
    const user = userEvent.setup();
    render(<DesiresEntryPage />);

    await waitFor(() => {
      expect(screen.getByText('أحمد')).toBeInTheDocument();
    });

    // Reason field only appears for أحمد (who already has wishes), not سارة
    expect(screen.getByLabelText('سبب التغيير - أحمد')).toBeInTheDocument();
    expect(screen.queryByLabelText('سبب التغيير - سارة')).not.toBeInTheDocument();

    // Change أحمد's wish 1 to آداب and enter reason
    await user.selectOptions(screen.getByLabelText('أحمد - الرغبة 1'), '2');
    await user.type(screen.getByLabelText('سبب التغيير - أحمد'), 'بعد مقابلة');

    await user.click(screen.getByRole('button', { name: /حفظ الرغبات/ }));

    await waitFor(() => {
      expect(desiresService.saveClassDesires).toHaveBeenCalledWith(5, {
        source: 'ENTRY',
        items: [
          {
            studentId: 101,
            wishes: [{ rank: 1, optionId: 2 }],
            reasonAr: 'بعد مقابلة',
          },
          {
            studentId: 102,
            wishes: [],
          },
        ],
      });
    });
  });
});
