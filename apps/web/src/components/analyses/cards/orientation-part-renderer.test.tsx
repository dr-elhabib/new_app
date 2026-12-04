import { render, screen } from '@testing-library/react';
import type { CardPart, OrientationPartData } from '@oriachad/shared';
import { describe, expect, it } from 'vitest';
import { renderParts } from './part-renderers';

const part = (data: OrientationPartData): CardPart => ({ key: 'ORIENTATION', titleAr: 'التوجيه المسبق', order: 4, data });

describe('ORIENTATION card part', () => {
  it('shows a student station with wishes, proposal and placement', () => {
    render(
      <>
        {renderParts([
          part({
            kind: 'STUDENT',
            stations: [
              {
                station: 'T1',
                status: 'CANDIDATE',
                statusOverridden: false,
                generalAverage: 13.5,
                wishes: [{ rank: 1, optionNameAr: 'رياضيات', profileAverage: 15, satisfied: true }],
                proposedOptionNameAr: 'رياضيات',
                proposedByOverride: false,
                outsideWishes: false,
                proposalWhyAr: 'الرغبة 1 محققة',
                placementOutcome: 'PLACED',
                placedOptionNameAr: 'رياضيات',
                placedByOverride: false,
                grantedWishRank: 1,
              },
            ],
          }),
        ])}
      </>,
    );
    expect(screen.getByText('ف1 — الفصل الأول')).toBeInTheDocument();
    expect(screen.getByText('الرغبة 1 محققة')).toBeInTheDocument();
    expect(screen.getByText(/\(الرغبة 1\)/)).toBeInTheDocument();
  });

  it('shows a group station with counts per status and per placed option', () => {
    render(
      <>
        {renderParts([
          part({
            kind: 'GROUP',
            stations: [
              {
                station: 'T1T2',
                total: 30,
                byStatus: { CANDIDATE: 25, NO_WISHES: 2, INCOMPLETE: 3, EXPECTED_REPEAT: 0, EXPECTED_LEAVE: 0, NO_STREAM_WISH: 0 },
                placed: 24,
                waiting: 1,
                byPlacedOption: [{ nameAr: 'جذع مشترك آداب', count: 10 }],
              },
            ],
          }),
        ])}
      </>,
    );
    expect(screen.getByText(/30 تلميذًا · 24 موجّهًا · 1 في الانتظار/)).toBeInTheDocument();
    expect(screen.getByText('دون رغبات: 2')).toBeInTheDocument();
    expect(screen.queryByText(/إعادة متوقعة/)).not.toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'جذع مشترك آداب' })).toBeInTheDocument();
  });

  it('says so when there is no station', () => {
    render(<>{renderParts([part({ kind: 'GROUP', stations: [] })])}</>);
    expect(screen.getByText('لا توجد نتيجة توجيه مسبق معتمدة.')).toBeInTheDocument();
  });
});
