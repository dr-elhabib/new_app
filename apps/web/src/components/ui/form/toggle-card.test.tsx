import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ToggleCard } from './toggle-card';

describe('ToggleCard', () => {
  it('toggles when the card is clicked', async () => {
    const onChange = vi.fn();
    render(
      <ToggleCard label="تلميذ معيد" checked={false} onCheckedChange={onChange} tone="amber" />,
    );
    await userEvent.click(screen.getByText('تلميذ معيد'));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch')).toBeInTheDocument();
  });

  it('renders subtext and reflects checked state on the switch', () => {
    render(
      <ToggleCard
        label="مسؤول القسم"
        subtext="دال"
        checked
        onCheckedChange={() => {}}
      />,
    );
    expect(screen.getByText('دال')).toBeInTheDocument();
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });
});
