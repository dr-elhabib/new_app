import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooFloat } from './OdooFloat';
import { OdooInteger } from './OdooInteger';

describe('OdooInteger', () => {
  it('renders integer value with formatted display', () => {
    render(<OdooInteger value={1500} placeholder="أدخل عدداً" />);
    const input = screen.getByPlaceholderText('أدخل عدداً') as HTMLInputElement;
    expect(input).toBeInTheDocument();
    expect(input.value).toBe('1,500');
  });

  it('updates value and calls onChange with parsed integer', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooInteger value={null} onChange={onChange} placeholder="العدد" />);
    const input = screen.getByPlaceholderText('العدد');
    await user.type(input, '42');
    expect(onChange).toHaveBeenCalledWith(42);
  });

  it('emits null when cleared', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooInteger value={10} onChange={onChange} placeholder="العدد" />);
    const input = screen.getByPlaceholderText('العدد');
    await user.clear(input);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('clamps to min and max on blur', () => {
    const onChange = vi.fn();
    render(<OdooInteger value={150} min={0} max={100} onChange={onChange} placeholder="العدد" />);
    const input = screen.getByPlaceholderText('العدد');
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith(100);
  });

  it('renders readOnly mode correctly', () => {
    render(<OdooInteger value={250} readOnly placeholder="العدد" />);
    const input = screen.getByPlaceholderText('العدد') as HTMLInputElement;
    expect(input).toHaveAttribute('readonly');
  });
});

describe('OdooFloat', () => {
  it('renders float value with fixed precision', () => {
    render(<OdooFloat value={123.4} precision={2} placeholder="العدد العشري" />);
    const input = screen.getByPlaceholderText('العدد العشري') as HTMLInputElement;
    expect(input.value).toBe('123.40');
  });

  it('parses comma as decimal separator', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooFloat value={null} precision={2} onChange={onChange} placeholder="عشري" />);
    const input = screen.getByPlaceholderText('عشري');
    await user.type(input, '12,5');
    expect(onChange).toHaveBeenCalledWith(12.5);
  });

  it('formats to fixed precision on blur', () => {
    const onChange = vi.fn();
    render(<OdooFloat value={5} precision={3} onChange={onChange} placeholder="عشري" />);
    const input = screen.getByPlaceholderText('عشري') as HTMLInputElement;
    fireEvent.blur(input);
    expect(input.value).toBe('5.000');
  });

  it('emits null when cleared', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooFloat value={3.14} onChange={onChange} placeholder="عشري" />);
    const input = screen.getByPlaceholderText('عشري');
    await user.clear(input);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('clamps to min and max on blur', () => {
    const onChange = vi.fn();
    render(<OdooFloat value={-5} min={0} max={10} onChange={onChange} placeholder="عشري" />);
    const input = screen.getByPlaceholderText('عشري');
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith(0);
  });
});
