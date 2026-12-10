import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { calculateOrganization, organizationFixtureMiddle } from '@oriachad/shared';
import { NewGroupsTab } from './NewGroupsTab';

describe('NewGroupsTab', () => {
  it('reject without a reason is refused; with a reason it calls putOverride GROUP_REQUEST REJECTED', () => {
    const res = calculateOrganization(organizationFixtureMiddle());
    const onDecide = vi.fn();
    const onAccept = vi.fn();

    render(
      <NewGroupsTab
        station="T1"
        result={res}
        readOnly={false}
        onDecide={onDecide}
        onAccept={onAccept}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'رفض' }));
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد القرار' }));
    expect(onDecide).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('سبب القرار'), {
      target: { value: 'لا توجد حجرات' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد القرار' }));
    expect(onDecide).toHaveBeenCalledWith({
      kind: 'GROUP_REQUEST',
      station: 'T1',
      rowKey: '1AM||',
      decision: 'REJECTED',
      value: null,
      reasonAr: 'لا توجد حجرات',
    });
  });

  it('shows «الأفواج المعتمدة كافية» when no row has proposedNew > 0', () => {
    const input = organizationFixtureMiddle();
    input.settings.feeders = [];
    const res = calculateOrganization(input);
    render(
      <NewGroupsTab
        station="T1"
        result={res}
        readOnly={false}
        onDecide={vi.fn()}
        onAccept={vi.fn()}
      />,
    );
    expect(screen.getByText('الأفواج المعتمدة كافية')).toBeInTheDocument();
  });
});
