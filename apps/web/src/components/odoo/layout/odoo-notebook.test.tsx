import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooNotebook } from './OdooNotebook';

describe('OdooNotebook', () => {
  const tabs = [
    { id: 'general', label: 'عام', content: <div>محتوى عام</div>, badge: 3 },
    { id: 'details', label: 'التفاصيل', content: <div>محتوى التفاصيل</div> },
    { id: 'history', label: 'السجل', content: <div>محتوى السجل</div>, disabled: true },
  ];

  it('renders tabs and displays default active tab panel', () => {
    render(<OdooNotebook tabs={tabs} defaultTab="general" />);
    expect(screen.getByRole('tab', { name: /عام/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('محتوى عام')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.queryByText('محتوى التفاصيل')).toBeNull();
  });

  it('switches tab panel and calls onChange on tab click', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooNotebook tabs={tabs} defaultTab="general" onChange={onChange} />);
    const detailsTab = screen.getByRole('tab', { name: /التفاصيل/i });
    await user.click(detailsTab);
    expect(onChange).toHaveBeenCalledWith('details');
    expect(screen.getByText('محتوى التفاصيل')).toBeInTheDocument();
    expect(screen.queryByText('محتوى عام')).toBeNull();
  });

  it('does not switch when clicking disabled tab', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooNotebook tabs={tabs} defaultTab="general" onChange={onChange} />);
    const disabledTab = screen.getByRole('tab', { name: /السجل/i });
    expect(disabledTab).toBeDisabled();
    await user.click(disabledTab);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText('محتوى عام')).toBeInTheDocument();
  });
});
