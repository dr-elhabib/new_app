import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PromptDialog } from './prompt-dialog';

describe('PromptDialog', () => {
  it('focuses the first field, blocks empty required fields, and returns values', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <PromptDialog
        open
        onOpenChange={() => {}}
        title="عنوان البطاقة الجديدة"
        fields={[{ name: 'titleAr', label: 'العنوان', required: true }]}
        onSubmit={onSubmit}
      />,
    );
    const input = screen.getByLabelText('العنوان');
    await waitFor(() => expect(document.activeElement).toBe(input));
    await user.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('هذا الحقل مطلوب');
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(input, 'بطاقة');
    await user.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(onSubmit).toHaveBeenCalledWith({ titleAr: 'بطاقة' });
  });

  it('supports two fields and a multiline note', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <PromptDialog
        open
        onOpenChange={() => {}}
        title="نشاط جديد"
        fields={[
          { name: 'titleAr', label: 'العنوان', required: true },
          { name: 'note', label: 'ملاحظة', multiline: true },
        ]}
        onSubmit={onSubmit}
      />,
    );
    await user.type(screen.getByLabelText('العنوان'), 'زيارة');
    await user.type(screen.getByLabelText('ملاحظة'), 'تفاصيل');
    await user.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(onSubmit).toHaveBeenCalledWith({ titleAr: 'زيارة', note: 'تفاصيل' });
  });
});
