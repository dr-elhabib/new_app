import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { OdooNotebook } from './OdooNotebook';

const tabs = [
  { id: 'a', label: 'أ', content: <div>A</div> },
  { id: 'b', label: 'ب', content: <div>B</div> },
];

describe('OdooNotebook', () => {
  it('pill variant marks the active tab selected and switches content', async () => {
    render(<OdooNotebook tabs={tabs} variant="pill" />);
    const a = screen.getByRole('tab', { name: 'أ' });
    expect(a).toHaveAttribute('aria-selected', 'true');
    expect(a.className).toMatch(/bg-primary/);
    await userEvent.click(screen.getByRole('tab', { name: 'ب' }));
    expect(screen.getByText('B')).toBeVisible();
  });

  it('defaults to the underline variant', () => {
    render(<OdooNotebook tabs={tabs} />);
    expect(screen.getByRole('tab', { name: 'أ' }).className).toMatch(/border-b-2/);
  });
});
