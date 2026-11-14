import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooMany2ManyCheckboxes } from './OdooMany2ManyCheckboxes';

describe('OdooMany2ManyCheckboxes', () => {
  const options = [
    { value: 'science', label: 'شعبة علوم تجريبية', description: 'مسار علمي' },
    { value: 'math', label: 'شعبة رياضيات', description: 'مسار دقيق' },
    { value: 'literary', label: 'شعبة آداب وفلسفة' },
  ];

  it('renders list of checkboxes with labels and descriptions', () => {
    render(
      <OdooMany2ManyCheckboxes
        options={options}
        selectedValues={['science']}
        onChange={() => {}}
      />
    );
    expect(screen.getByLabelText(/شعبة علوم تجريبية/i)).toBeChecked();
    expect(screen.getByLabelText(/شعبة رياضيات/i)).not.toBeChecked();
    expect(screen.getByText('مسار علمي')).toBeInTheDocument();
  });

  it('calls onChange with updated array when checking an unselected item', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooMany2ManyCheckboxes
        options={options}
        selectedValues={['science']}
        onChange={onChange}
      />
    );
    const mathCheckbox = screen.getByLabelText(/شعبة رياضيات/i);
    await user.click(mathCheckbox);
    expect(onChange).toHaveBeenCalledWith(['science', 'math']);
  });

  it('calls onChange with updated array when unchecking a selected item', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooMany2ManyCheckboxes
        options={options}
        selectedValues={['science', 'math']}
        onChange={onChange}
      />
    );
    const scienceCheckbox = screen.getByLabelText(/شعبة علوم تجريبية/i);
    await user.click(scienceCheckbox);
    expect(onChange).toHaveBeenCalledWith(['math']);
  });
});
