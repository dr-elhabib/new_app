import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooSelection } from './OdooSelection';

describe('OdooSelection', () => {
  const options = [
    { value: 'draft', label: 'مسودة' },
    { value: 'confirmed', label: 'مؤكد' },
    { value: 'done', label: 'مكتمل' },
  ];

  it('renders select with options and default placeholder', () => {
    render(<OdooSelection options={options} placeholder="اختر الحالة..." />);
    expect(screen.getByRole('combobox')).toBeInTheDocument();
    expect(screen.getByText('اختر الحالة...')).toBeInTheDocument();
    expect(screen.getByText('مسودة')).toBeInTheDocument();
  });

  it('calls onChange when user selects an option', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooSelection options={options} value="draft" onChange={onChange} />);
    const select = screen.getByRole('combobox');
    await user.selectOptions(select, 'confirmed');
    expect(onChange).toHaveBeenCalledWith('confirmed');
  });

  it('renders readOnly mode as styled non-editable text', () => {
    render(<OdooSelection options={options} value="done" readOnly />);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByText('مكتمل')).toBeInTheDocument();
  });

  it('disables select when disabled prop is true', () => {
    render(<OdooSelection options={options} value="draft" disabled />);
    expect(screen.getByRole('combobox')).toBeDisabled();
  });
});
