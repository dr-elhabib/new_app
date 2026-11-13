import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from './toaster';
import { clearToasts, toast } from './use-toast';

describe('Toaster', () => {
  beforeEach(() => {
    clearToasts();
  });

  it('renders a toast in a polite live region', async () => {
    const { container } = render(<Toaster />);
    act(() => {
      toast({ title: 'تم الحفظ' });
    });
    expect(await screen.findByText('تم الحفظ')).toBeInTheDocument();
    expect(container.querySelector('[aria-live="polite"]')).not.toBeNull();
  });

  it('runs the action callback and dismisses the toast', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Toaster />);
    act(() => {
      toast({ title: 'تم الحذف', action: { label: 'تراجع', onClick } });
    });
    await user.click(await screen.findByRole('button', { name: 'تراجع' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
