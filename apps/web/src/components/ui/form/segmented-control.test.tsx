import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedControl } from './segmented-control';

const opts = [
  { value: 'M', label: 'ذكر' },
  { value: 'F', label: 'أنثى' },
];

describe('SegmentedControl', () => {
  it('marks the active option and selects on click', async () => {
    const onChange = vi.fn();
    render(<SegmentedControl value="M" onChange={onChange} options={opts} aria-label="الجنس" />);
    expect(screen.getByRole('radio', { name: 'ذكر' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'أنثى' })).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(screen.getByRole('radio', { name: 'أنثى' }));
    expect(onChange).toHaveBeenCalledWith('F');
  });

  it('exposes a radiogroup with an accessible name', () => {
    render(<SegmentedControl value="M" onChange={() => {}} options={opts} aria-label="الجنس" />);
    expect(screen.getByRole('radiogroup', { name: 'الجنس' })).toBeInTheDocument();
  });
});
