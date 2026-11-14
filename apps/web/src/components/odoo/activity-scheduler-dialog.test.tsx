import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActivitySchedulerDialog } from './ActivitySchedulerDialog';

describe('ActivitySchedulerDialog', () => {
  it('renders open dialog with activity types, date input, and submits form', async () => {
    const onSchedule = vi.fn();
    const onOpenChange = vi.fn();
    const user = userEvent.setup();

    render(
      <ActivitySchedulerDialog
        open={true}
        onOpenChange={onOpenChange}
        onSchedule={onSchedule}
      />,
    );

    expect(screen.getByRole('heading', { name: 'جدولة نشاط جديد' })).toBeInTheDocument();

    // Select activity type
    const typeSelect = screen.getByLabelText('نوع النشاط');
    expect(typeSelect).toBeInTheDocument();
    fireEvent.change(typeSelect, { target: { value: 'parent_summon' } });

    // Fill note
    const noteInput = screen.getByLabelText('الهدف أو الملاحظة');
    await user.type(noteInput, 'مناقشة تراجع النتائج');

    // Submit
    const submitBtn = screen.getByRole('button', { name: 'تأكيد الجدولة' });
    await user.click(submitBtn);

    expect(onSchedule).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'parent_summon',
        typeLabel: 'استدعاء ولي أمر',
        note: 'مناقشة تراجع النتائج',
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
