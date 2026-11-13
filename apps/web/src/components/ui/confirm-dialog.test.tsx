import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './confirm-dialog';

function renderDialog(overrides: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) {
  const onOpenChange = vi.fn();
  const onConfirm = vi.fn();
  render(
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title="حذف البطاقة"
      description="لا يمكن التراجع عن هذا الإجراء."
      onConfirm={onConfirm}
      {...overrides}
    />,
  );
  return { onOpenChange, onConfirm };
}

describe('ConfirmDialog', () => {
  it('is an alert dialog with focus on cancel', async () => {
    renderDialog();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    const cancel = screen.getByRole('button', { name: 'إلغاء' });
    await waitFor(() => expect(cancel).toHaveFocus());
  });

  it('cancelling only reports the close and never confirms', async () => {
    const user = userEvent.setup();
    const { onOpenChange, onConfirm } = renderDialog();
    await user.click(screen.getByRole('button', { name: 'إلغاء' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms exactly once and renders the destructive variant', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderDialog({
      destructive: true,
      confirmLabel: 'حذف',
      title: 'حذف',
    });
    const confirm = screen.getByRole('button', { name: 'حذف' });
    expect(confirm.className).toMatch(/bg-destructive/);
    await user.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('marks the confirm button busy and disabled while submitting', () => {
    renderDialog({ busy: true, confirmLabel: 'حفظ' });
    const confirm = screen.getByRole('button', { name: 'حفظ' });
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute('aria-busy', 'true');
  });
});
