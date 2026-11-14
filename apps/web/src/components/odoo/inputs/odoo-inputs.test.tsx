import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

describe('OdooInput', () => {
  it('renders standard variant with border', async () => {
    const { OdooInput } = await import('./index');
    render(<OdooInput placeholder="ابحث..." />);
    const input = screen.getByPlaceholderText('ابحث...');
    expect(input).toBeInTheDocument();
    expect(input.parentElement?.className).toContain('border');
  });

  it('renders inline variant with transparent bg', async () => {
    const { OdooInput } = await import('./index');
    render(<OdooInput variant="inline" placeholder="عدّل" />);
    expect(screen.getByPlaceholderText('عدّل').className).toContain('bg-transparent');
  });

  it('shows clear button and calls onClear', async () => {
    const { OdooInput } = await import('./index');
    const onClear = vi.fn();
    const user = userEvent.setup();
    render(<OdooInput value="نص" onClear={onClear} onChange={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'مسح' }));
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('hides clear button when value is empty', async () => {
    const { OdooInput } = await import('./index');
    render(<OdooInput value="" onClear={() => {}} onChange={() => {}} />);
    expect(screen.queryByRole('button', { name: 'مسح' })).toBeNull();
  });

  it('renders left and right icons', async () => {
    const { OdooInput } = await import('./index');
    render(<OdooInput leftIcon={<span data-testid="left" />} rightIcon={<span data-testid="right" />} />);
    expect(screen.getByTestId('left')).toBeInTheDocument();
    expect(screen.getByTestId('right')).toBeInTheDocument();
  });
});

describe('OdooTextarea', () => {
  it('renders and accepts multiline text', async () => {
    const { OdooTextarea } = await import('./index');
    render(<OdooTextarea placeholder="ملاحظات..." />);
    expect(screen.getByPlaceholderText('ملاحظات...')).toBeInTheDocument();
  });

  it('auto-resizes height on input', async () => {
    const { OdooTextarea } = await import('./index');
    const user = userEvent.setup();
    const { container } = render(<OdooTextarea />);
    const textarea = container.querySelector('textarea')!;
    expect(textarea.style.overflow).toBe('hidden');
    Object.defineProperty(textarea, 'scrollHeight', { configurable: true, value: 120 });
    await user.type(textarea, 'سطر');
    expect(textarea.style.height).toBe('120px');
  });
});
