import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './dialog';

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>فتح</DialogTrigger>
      <DialogContent>
        <DialogTitle>عنوان النافذة</DialogTitle>
        <DialogDescription>وصف النافذة</DialogDescription>
        <button type="button">داخل النافذة</button>
      </DialogContent>
    </Dialog>
  );
}

describe('Dialog', () => {
  it('moves focus into the dialog, traps Tab, closes on Escape, and returns focus', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'فتح' });
    await user.click(opener);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog.className).toMatch(/overscroll-contain/);
    expect(dialog.className).toMatch(/motion-reduce:animate-none/);

    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
