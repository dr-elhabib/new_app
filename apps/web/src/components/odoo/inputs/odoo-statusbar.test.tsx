import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooStatusbar, type OdooStatusbarStage } from './OdooStatusbar';

describe('OdooStatusbar', () => {
  const sampleStages: OdooStatusbarStage[] = [
    { value: 'draft', label: 'مسودة' },
    { value: 'confirmed', label: 'مؤكد' },
    { value: 'done', label: 'مكتمل' },
    { value: 'cancelled', label: 'ملغي', fold: true },
  ];

  it('sets aria-current="step" on the active stage', () => {
    render(<OdooStatusbar stages={sampleStages} currentValue="confirmed" />);

    const confirmedBtn = screen.getByRole('button', { name: 'مؤكد' });
    expect(confirmedBtn).toHaveAttribute('aria-current', 'step');

    const draftBtn = screen.getByRole('button', { name: 'مسودة' });
    expect(draftBtn).not.toHaveAttribute('aria-current');

    const doneBtn = screen.getByRole('button', { name: 'مكتمل' });
    expect(doneBtn).not.toHaveAttribute('aria-current');
  });

  it('calls onChange with stage value when an inactive stage is clicked', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(
      <OdooStatusbar
        stages={sampleStages}
        currentValue="draft"
        onChange={onChange}
      />,
    );

    const confirmedBtn = screen.getByRole('button', { name: 'مؤكد' });
    await user.click(confirmedBtn);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('confirmed');
  });

  it('does not trigger onChange when clicked in readOnly mode', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(
      <OdooStatusbar
        stages={sampleStages}
        currentValue="draft"
        onChange={onChange}
        readOnly={true}
      />,
    );

    const confirmedBtn = screen.getByRole('button', { name: 'مؤكد' });
    await user.click(confirmedBtn);

    expect(onChange).not.toHaveBeenCalled();
    expect(confirmedBtn).toBeDisabled();
  });

  it('hides folded stages when inactive but displays them when active', () => {
    const { rerender } = render(
      <OdooStatusbar stages={sampleStages} currentValue="draft" />,
    );

    // Folded stage 'cancelled' should not be displayed when inactive
    expect(screen.queryByRole('button', { name: 'ملغي' })).not.toBeInTheDocument();

    // When 'cancelled' becomes the active stage, it should be visible
    rerender(<OdooStatusbar stages={sampleStages} currentValue="cancelled" />);
    const cancelledBtn = screen.getByRole('button', { name: 'ملغي' });
    expect(cancelledBtn).toBeInTheDocument();
    expect(cancelledBtn).toHaveAttribute('aria-current', 'step');
  });

  it('supports keyboard navigation via Enter and Space keys', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(
      <OdooStatusbar
        stages={sampleStages}
        currentValue="draft"
        onChange={onChange}
      />,
    );

    const doneBtn = screen.getByRole('button', { name: 'مكتمل' });
    doneBtn.focus();
    expect(doneBtn).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('done');

    onChange.mockClear();
    await user.keyboard(' ');
    expect(onChange).toHaveBeenCalledWith('done');
  });

  it('complies with Web Interface Guidelines: uses transition-colors and focus rings without transition-all', () => {
    render(<OdooStatusbar stages={sampleStages} currentValue="draft" />);

    const buttons = screen.getAllByRole('button');
    for (const btn of buttons) {
      expect(btn.className).toContain('transition-colors');
      expect(btn.className).not.toContain('transition-all');
      expect(btn.className).toContain('focus-visible:ring-2');
      expect(btn.className).toContain('focus-visible:ring-ring');
    }
  });

  it('applies custom className to the container', () => {
    const { container } = render(
      <OdooStatusbar
        stages={sampleStages}
        currentValue="draft"
        className="custom-statusbar-class"
      />,
    );

    const wrapper = container.querySelector('.odoo-statusbar');
    expect(wrapper).toBeInTheDocument();
    expect(wrapper).toHaveClass('custom-statusbar-class');
  });

  it('is exported from the index barrel file', async () => {
    const inputs = await import('./index');
    expect(inputs.OdooStatusbar).toBeDefined();
    expect(typeof inputs.OdooStatusbar).toBe('function');
  });
});
