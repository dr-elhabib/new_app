import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Term } from '@oriachad/shared';
import { reviewCardsService } from '@/services/review-cards.service';
import { BatchGenerateDialog } from './BatchGenerateDialog';

describe('BatchGenerateDialog', () => {
  it('pre-populates preselected studentIds and calls generateBatch', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(reviewCardsService, 'generateBatch').mockResolvedValue({
      batchId: 12,
      generatedCount: 2,
      skippedFinalizedCount: 0,
      skippedNoGradesCount: 0,
      cardIds: [1, 2],
    });
    const onGenerated = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <BatchGenerateDialog
        open
        onClose={onClose}
        classes={[]}
        initialStudentIds={[10, 20]}
        referenceTerm={Term.T1}
        targetTerm={Term.T2}
        onGenerated={onGenerated}
      />,
    );

    expect(screen.getByText(/سيتم التوليد لعدد/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'توليد البطاقات' }));

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceType: 'ANALYSIS',
        studentIds: [10, 20],
        referenceTerm: Term.T1,
        targetTerm: Term.T2,
      }),
    );
    expect(onGenerated).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
