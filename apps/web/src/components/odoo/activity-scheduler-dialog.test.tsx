import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActivitySchedulerDialog } from './ActivitySchedulerDialog';

describe('ActivitySchedulerDialog', () => {
  it('renders open dialog with Odoo badge select, priority stars, date input, and submits form', async () => {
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

    // Select activity type via OdooBadgeSelect
    const summonRadio = screen.getByRole('radio', { name: 'استدعاء ولي أمر' });
    expect(summonRadio).toBeInTheDocument();
    await user.click(summonRadio);
    expect(summonRadio).toHaveAttribute('aria-checked', 'true');

    // Select priority via OdooPriority (select 2 stars out of 3)
    const star2 = screen.getByRole('radio', { name: '2 من 3' });
    expect(star2).toBeInTheDocument();
    await user.click(star2);

    // Fill note via OdooInput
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
        priority: 2,
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
