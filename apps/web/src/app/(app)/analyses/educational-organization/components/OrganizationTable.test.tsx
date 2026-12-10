import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { calculateOrganization, organizationFixtureMiddle } from '@oriachad/shared';
import { OrganizationTable } from './OrganizationTable';

describe('OrganizationTable', () => {
  it('1AM shortfall row is red, level heading shows totals equal to its rows, and clicking opens row panel', () => {
    const res = calculateOrganization(organizationFixtureMiddle());
    const onOpenRow = vi.fn();

    render(<OrganizationTable result={res} onOpenRow={onOpenRow} />);

    const row1AM = screen.getByTestId('org-row-1AM||');
    expect(row1AM.className).toContain('rose');
    fireEvent.click(row1AM);
    expect(onOpenRow).toHaveBeenCalledWith(res.rows.find((r) => r.row.key === '1AM||'));

    const lvlHeading = screen.getByTestId('org-level-1AM');
    expect(lvlHeading).toHaveTextContent('172');
  });

  it('shows الفرق column when previous is provided', () => {
    const res = calculateOrganization(organizationFixtureMiddle());
    render(<OrganizationTable result={res} previous={res} onOpenRow={vi.fn()} />);
    expect(screen.getByText('الفرق')).toBeInTheDocument();
  });
});
