import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooInput } from './OdooInput';
import { OdooMonetary } from './OdooMonetary';
import { OdooPercentage } from './OdooPercentage';
import { OdooTextarea } from './OdooTextarea';

describe('OdooInput', () => {
  it('renders standard variant with border and placeholder', () => {
    render(<OdooInput placeholder="ابحث..." />);
    const input = screen.getByPlaceholderText('ابحث...');
    expect(input).toBeInTheDocument();
    expect(input.parentElement?.className).toContain('border');
  });

  it('renders inline variant with transparent bg', () => {
    render(<OdooInput variant="inline" placeholder="عدّل" />);
    expect(screen.getByPlaceholderText('عدّل').className).toContain('bg-transparent');
  });

  it('shows clear button and calls onClear', async () => {
    const onClear = vi.fn();
    const user = userEvent.setup();
    render(<OdooInput value="نص" onClear={onClear} onChange={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'مسح' }));
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('hides clear button when value is empty', () => {
    render(<OdooInput value="" onClear={() => {}} onChange={() => {}} />);
    expect(screen.queryByRole('button', { name: 'مسح' })).toBeNull();
  });

  it('renders left and right icons', () => {
    render(<OdooInput leftIcon={<span data-testid="left" />} rightIcon={<span data-testid="right" />} />);
    expect(screen.getByTestId('left')).toBeInTheDocument();
    expect(screen.getByTestId('right')).toBeInTheDocument();
  });
});

describe('OdooTextarea', () => {
  it('renders and accepts multiline text', () => {
    render(<OdooTextarea placeholder="ملاحظات..." />);
    expect(screen.getByPlaceholderText('ملاحظات...')).toBeInTheDocument();
  });

  it('auto-resizes height on input', async () => {
    const user = userEvent.setup();
    const { container } = render(<OdooTextarea />);
    const textarea = container.querySelector('textarea')!;
    expect(textarea.style.overflow).toBe('hidden');
    Object.defineProperty(textarea, 'scrollHeight', { configurable: true, value: 120 });
    await user.type(textarea, 'سطر');
    expect(textarea.style.height).toBe('120px');
  });

  it('renders inline variant', () => {
    const { container } = render(<OdooTextarea variant="inline" />);
    expect(container.firstChild).toHaveClass('border-b');
  });

  it('shows clear button and calls onClear', async () => {
    const onClear = vi.fn();
    const user = userEvent.setup();
    render(<OdooTextarea value="نص طويل" onClear={onClear} onChange={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'مسح' }));
    expect(onClear).toHaveBeenCalledOnce();
  });
});

describe('OdooMonetary', () => {
  it('displays default currency symbol د.ج', () => {
    render(<OdooMonetary value={1500} onChange={() => {}} />);
    expect(screen.getByText('د.ج')).toBeInTheDocument();
  });

  it('displays custom currency symbol and respects currencyPosition', () => {
    const { rerender } = render(<OdooMonetary value={250} currency="DA" currencyPosition="start" onChange={() => {}} />);
    expect(screen.getByText('DA')).toBeInTheDocument();

    rerender(<OdooMonetary value={250} currency="€" currencyPosition="end" onChange={() => {}} />);
    expect(screen.getByText('€')).toBeInTheDocument();
  });

  it('formats decimals on blur and displays formatted number', async () => {
    const user = userEvent.setup();
    render(<OdooMonetary defaultValue={1250.5} decimalScale={2} />);
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('1,250.50');

    // On focus, shows raw numeric value for easy editing
    await user.click(input);
    expect(input).toHaveValue('1250.5');

    // On blur, returns to formatted value
    await user.tab();
    expect(input).toHaveValue('1,250.50');
  });

  it('invokes onChange with parsed number when typing', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooMonetary onChange={onChange} />);
    const input = screen.getByRole('textbox');
    await user.type(input, '500');
    expect(onChange).toHaveBeenLastCalledWith(500, expect.anything());
  });

  it('renders inline variant with transparent bg', () => {
    render(<OdooMonetary variant="inline" placeholder="المبلغ" />);
    const input = screen.getByPlaceholderText('المبلغ');
    expect(input.className).toContain('bg-transparent');
  });

  it('shows clear button and invokes onClear', async () => {
    const onClear = vi.fn();
    const user = userEvent.setup();
    render(<OdooMonetary value={100} onClear={onClear} onChange={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'مسح' }));
    expect(onClear).toHaveBeenCalledOnce();
  });
});

describe('OdooPercentage', () => {
  it('renders percentage input with % sign and mini bar', () => {
    render(<OdooPercentage value={45} onChange={() => {}} />);
    expect(screen.getByText('%')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar');
    expect(bar).toBeInTheDocument();
    expect(bar).toHaveAttribute('aria-valuenow', '45');
    expect(bar.querySelector('div')).toHaveStyle({ width: '45%' });
  });

  it('parses numbers up to 100 and clamps values exceeding 100', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooPercentage onChange={onChange} />);
    const input = screen.getByRole('spinbutton');

    await user.type(input, '75');
    expect(onChange).toHaveBeenLastCalledWith(75, expect.anything());

    await user.clear(input);
    await user.type(input, '150');
    expect(onChange).toHaveBeenLastCalledWith(100, expect.anything());
    expect(input).toHaveValue(100);
  });

  it('clamps negative numbers to 0', async () => {
    const onChange = vi.fn();
    render(<OdooPercentage onChange={onChange} />);
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '-20' } });
    expect(onChange).toHaveBeenLastCalledWith(0, expect.anything());
    expect(input).toHaveValue(0);
  });

  it('can hide mini bar if showBar is false', () => {
    render(<OdooPercentage value={50} showBar={false} onChange={() => {}} />);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('renders inline variant with transparent background', () => {
    render(<OdooPercentage variant="inline" placeholder="النسبة" />);
    const input = screen.getByPlaceholderText('النسبة');
    expect(input.className).toContain('bg-transparent');
  });
});
