import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdviserSpecialtiesView, ClassDetail, SpecialtyView } from '@oriachad/shared';
import { ClassSpecialtyDialog } from './ClassSpecialtyDialog';

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

function specialty(
  id: number,
  code: string,
  streamCode: 'TM' | 'LE',
  nameAr: string,
): SpecialtyView {
  return {
    id,
    code,
    streamCode,
    streamNameAr: streamCode === 'TM' ? 'الهندسة' : 'لغات أجنبية',
    nameAr,
    nameVariants: [nameAr],
    orderIndex: id,
    retired: false,
  };
}

const catalogue: SpecialtyView[] = [
  specialty(1, 'ENG_CIV', 'TM', 'هندسة مدنية'),
  specialty(2, 'ENG_ELEC', 'TM', 'هندسة كهربائية'),
  specialty(5, 'LE_DE', 'LE', 'ألمانية'),
];

const offer: AdviserSpecialtiesView = { offered: [2, 5] };

const updated: ClassDetail = {
  id: 7,
  code: '2AS-TM1',
  level: '2AS',
  stream: 'TM',
  levelId: 8,
  levelNameAr: 'ثانية ثانوي',
  streamId: 3,
  streamNameAr: 'الهندسة',
  specialtyId: 2,
  specialtyNameAr: 'هندسة كهربائية',
  pendingSpecialty: null,
  headTeacher: null,
  presidentStudent: null,
  headcount: 0,
  boys: 0,
  girls: 0,
  repeaters: 0,
  breakSlots: [],
  professors: [],
};

describe('ClassSpecialtyDialog', () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/specialties') return catalogue;
      if (url === '/profile/specialties') return offer;
      if (url === '/classes/7') return updated;
      return {};
    });
  });

  it("lists only the offered specialties of the class's stream and saves the choice", async () => {
    const onSuccess = vi.fn();
    render(
      <ClassSpecialtyDialog
        open
        onOpenChange={vi.fn()}
        classId={7}
        classCode="2AS-TM1"
        currentSpecialtyId={null}
        onSuccess={onSuccess}
      />,
    );

    const select = await screen.findByRole('combobox', { name: 'تخصص القسم' });
    const labels = Array.from((select as HTMLSelectElement).options)
      .filter((o) => o.value !== '')
      .map((o) => o.textContent);
    expect(labels).toEqual(['بدون تخصص', 'هندسة كهربائية']);

    fireEvent.change(select, { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ التخصص' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/classes/7', {
        method: 'PATCH',
        body: JSON.stringify({ specialtyId: 2 }),
      });
    });
    expect(onSuccess).toHaveBeenCalledWith(updated);
  });

  it('explains when the stream has no offered specialty', async () => {
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/specialties') return catalogue;
      if (url === '/profile/specialties') return { offered: [5] } satisfies AdviserSpecialtiesView;
      return {};
    });
    render(
      <ClassSpecialtyDialog
        open
        onOpenChange={vi.fn()}
        classId={7}
        classCode="2AS-TM1"
        currentSpecialtyId={null}
      />,
    );

    expect(
      await screen.findByText(/لا يوجد تخصص متوفر لهذه الشعبة/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ التخصص' })).toBeDisabled();
  });
});
