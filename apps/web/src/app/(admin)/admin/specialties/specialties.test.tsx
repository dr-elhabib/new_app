import type { SpecialtyView } from '@oriachad/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { specialtiesService } from '@/services/specialties.service';
import AdminSpecialtiesPage from './page';

vi.mock('@/services/specialties.service', () => ({
  specialtiesService: {
    list: vi.fn(),
    adminList: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    retire: vi.fn(),
  },
}));

const MOCK_SPECIALTIES: SpecialtyView[] = [
  {
    id: 1,
    code: 'CIV',
    streamCode: 'TM',
    streamNameAr: 'الهندسة',
    nameAr: 'هندسة مدنية',
    nameVariants: ['هندسة مدنية', 'مدنية'],
    orderIndex: 1,
    retired: false,
  },
  {
    id: 2,
    code: 'GER',
    streamCode: 'LE',
    streamNameAr: 'لغات أجنبية',
    nameAr: 'لغة ألمانية',
    nameVariants: ['لغة ألمانية', 'ألمانية'],
    orderIndex: 1,
    retired: false,
  },
  {
    id: 3,
    code: 'OLD_LANG',
    streamCode: 'LE',
    streamNameAr: 'لغات أجنبية',
    nameAr: 'لغة قديمة',
    nameVariants: ['لغة قديمة'],
    orderIndex: 2,
    retired: true,
  },
];

describe('AdminSpecialtiesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists specialties grouped under الهندسة and لغات أجنبية', async () => {
    vi.mocked(specialtiesService.adminList).mockResolvedValue(MOCK_SPECIALTIES);

    render(<AdminSpecialtiesPage />);

    expect(await screen.findByRole('heading', { name: 'الهندسة' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'لغات أجنبية' })).toBeInTheDocument();
    expect(screen.getByText('هندسة مدنية')).toBeInTheDocument();
    expect(screen.getByText('لغة ألمانية')).toBeInTheDocument();
    expect(screen.getByText('متقاعد')).toBeInTheDocument();
  });

  it('opens create dialog and submits a new specialty', async () => {
    vi.mocked(specialtiesService.adminList).mockResolvedValue([]);
    vi.mocked(specialtiesService.create).mockResolvedValue(MOCK_SPECIALTIES[0]!);

    render(<AdminSpecialtiesPage />);
    await waitFor(() => expect(specialtiesService.adminList).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: 'إضافة تخصص' }));

    fireEvent.change(screen.getByLabelText(/الشعبة/), { target: { value: 'TM' } });
    fireEvent.change(screen.getByLabelText(/^الرمز/), { target: { value: 'ELEC' } });
    fireEvent.change(screen.getByLabelText(/الاسم بالعربية/), { target: { value: 'هندسة كهربائية' } });
    fireEvent.change(screen.getByLabelText(/الصيغ البديلة/), {
      target: { value: 'هندسة كهربائية، كهربائية' },
    });
    fireEvent.change(screen.getByLabelText(/الترتيب/), { target: { value: '2' } });

    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));

    await waitFor(() =>
      expect(specialtiesService.create).toHaveBeenCalledWith({
        streamCode: 'TM',
        code: 'ELEC',
        nameAr: 'هندسة كهربائية',
        nameVariants: ['هندسة كهربائية', 'كهربائية'],
        orderIndex: 2,
      }),
    );
  });

  it('confirms and retires a specialty', async () => {
    const user = userEvent.setup();
    vi.mocked(specialtiesService.adminList).mockResolvedValue([MOCK_SPECIALTIES[0]!]);
    vi.mocked(specialtiesService.retire).mockResolvedValue({
      ...MOCK_SPECIALTIES[0]!,
      retired: true,
    });

    render(<AdminSpecialtiesPage />);
    await screen.findByText('هندسة مدنية');

    await user.click(screen.getByRole('button', { name: 'تقاعد' }));
    await user.click(screen.getByRole('button', { name: 'تأكيد التقاعد' }));

    await waitFor(() => expect(specialtiesService.retire).toHaveBeenCalledWith(1));
  });

  it('names the create dialog by its title and closes it on Escape', async () => {
    vi.mocked(specialtiesService.adminList).mockResolvedValue([]);

    render(<AdminSpecialtiesPage />);
    await waitFor(() => expect(specialtiesService.adminList).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: 'إضافة تخصص' }));
    expect(screen.getByRole('dialog', { name: 'إضافة تخصص جديد' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
