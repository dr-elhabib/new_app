import type { DesireChangeView } from '@oriachad/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DesireHistoryTimeline } from './DesireHistoryTimeline';

const optionNameById: Record<number, string> = {
  1: 'آداب',
  2: 'علوم وتكنولوجيا',
};

describe('DesireHistoryTimeline', () => {
  it('renders nothing when the list is empty', () => {
    const { container } = render(
      <DesireHistoryTimeline changes={[]} optionNameById={optionNameById} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('shows الإدخال الأول when before is empty and formats each change line', () => {
    const changes: DesireChangeView[] = [
      {
        id: 1,
        studentId: 10,
        changedAt: '2026-11-15T10:00:00.000Z',
        source: 'GRID',
        before: [],
        after: [
          { rank: 1, optionId: 2 },
          { rank: 2, optionId: 1 },
        ],
        reasonAr: null,
      },
      {
        id: 2,
        studentId: 10,
        changedAt: '2027-02-10T14:30:00.000Z',
        source: 'ENTRY',
        before: [
          { rank: 1, optionId: 2 },
          { rank: 2, optionId: 1 },
        ],
        after: [
          { rank: 1, optionId: 1 },
          { rank: 2, optionId: 2 },
        ],
        reasonAr: 'بعد مقابلة',
      },
    ];

    render(<DesireHistoryTimeline changes={changes} optionNameById={optionNameById} />);

    expect(screen.getByText(/الإدخال الأول/)).toBeInTheDocument();
    expect(
      screen.getByText('2027-02-10 ← ر1 آداب، ر2 علوم وتكنولوجيا — بعد مقابلة'),
    ).toBeInTheDocument();
  });
});
