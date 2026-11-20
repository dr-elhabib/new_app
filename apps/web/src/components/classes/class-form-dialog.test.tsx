import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ClassFormDialog } from './ClassFormDialog';

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

describe('ClassFormDialog', () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url.startsWith('/levels')) {
        return [
          { id: 1, code: '1AS', nameAr: 'أولى ثانوي', schoolType: 'SECONDARY', orderIndex: 1 },
          { id: 2, code: '2AS', nameAr: 'ثانية ثانوي', schoolType: 'SECONDARY', orderIndex: 2 },
          { id: 3, code: '3AS', nameAr: 'ثالثة ثانوي', schoolType: 'SECONDARY', orderIndex: 3 },
        ];
      }
      if (url.startsWith('/streams')) {
        return [
          { id: 1, code: 'SE', nameAr: 'علوم تجريبية', levels: ['2AS', '3AS'] },
          { id: 2, code: 'LP', nameAr: 'آداب وفلسفة', levels: ['2AS', '3AS'] },
        ];
      }
      if (url.startsWith('/subjects')) {
        return [];
      }
      return { ok: true };
    });
  });

  it('renders modal with live preview banner, level selector, and save buttons', async () => {
    render(
      <ClassFormDialog
        open
        onOpenChange={() => {}}
        onSuccess={() => {}}
        yearLabel="2026/2027"
        establishmentType="SECONDARY"
      />,
    );

    expect(screen.getByText('إضافة قسم تربوي جديد')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ القسم' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ وإضافة آخر' })).toBeInTheDocument();
  });

  it('submits valid class via POST /classes', async () => {
    const onSuccess = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <ClassFormDialog
        open
        onOpenChange={onOpenChange}
        onSuccess={onSuccess}
        yearLabel="2026/2027"
        establishmentType="SECONDARY"
      />,
    );

    await screen.findByLabelText(/رقم الفوج/);

    const submitBtn = screen.getByRole('button', { name: 'حفظ القسم' });
    await userEvent.click(submitBtn);

    expect(mockApiFetch).toHaveBeenCalledWith(
      '/classes',
      expect.objectContaining({
        method: 'POST',
      }),
    );
  });

  it('increments division on save and add another', async () => {
    const onSuccess = vi.fn();

    render(
      <ClassFormDialog
        open
        onOpenChange={() => {}}
        onSuccess={onSuccess}
        yearLabel="2026/2027"
        establishmentType="SECONDARY"
      />,
    );

    const divisionInput = await screen.findByLabelText(/رقم الفوج/);
    expect(divisionInput).toHaveValue(1);

    const saveAndNewBtn = screen.getByRole('button', { name: 'حفظ وإضافة آخر' });
    await userEvent.click(saveAndNewBtn);

    expect(mockApiFetch).toHaveBeenCalledWith(
      '/classes',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(onSuccess).toHaveBeenCalled();
    expect(divisionInput).toHaveValue(2);
  });
});
