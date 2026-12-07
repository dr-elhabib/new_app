import type { ProgressivePartData } from '@oriachad/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderProgressivePart } from './progressive-part-renderer';

describe('renderProgressivePart', () => {
  it('renders STUDENT station with «حتى تاريخ الاعتماد (date)» beside handled states', () => {
    const data: ProgressivePartData = {
      kind: 'STUDENT',
      stations: [
        {
          station: 'T1T2',
          finalizedAt: '2027-03-20T10:00:00Z',
          previousProposedOptionNameAr: 'علوم وتكنولوجيا',
          proposedOptionNameAr: 'آداب',
          previousPlacedOptionNameAr: 'علوم وتكنولوجيا',
          placedOptionNameAr: 'آداب',
          wish1ProfileDelta: -1.5,
          wishChanges: 1,
          findings: [
            {
              diagnosisTitleAr: 'تراجع ملمح الرغبة 1',
              whyAr: 'تطور ملمح الرغبة 1 ≤ -1',
              handled: 'HANDLED',
            },
          ],
        },
      ],
    };

    render(<>{renderProgressivePart(data)}</>);
    expect(screen.getByText(/حتى تاريخ الاعتماد \(2027-03-20\)/)).toBeInTheDocument();
    expect(screen.getByText(/عولجت/)).toBeInTheDocument();
  });
});
