import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { StepCompletionMode, type TaskStepView } from '@oriachad/shared';
import { TaskStepsList } from './TaskStepsList';

function makeStep(overrides: Partial<TaskStepView> = {}): TaskStepView {
  return {
    position: 1,
    titleAr: 'خطوة تجريبية',
    kind: 'MANUAL',
    target: null,
    dependsOnPositions: [],
    doneOn: null,
    note: null,
    attachmentFileId: null,
    done: false,
    blocked: false,
    completionMode: StepCompletionMode.MANUAL,
    autoSourceRef: null,
    suggestedDone: false,
    ...overrides,
  };
}

function renderList(
  steps: TaskStepView[],
  opts: {
    isPlanned?: boolean;
    inProgress?: boolean;
    onCompleteStep?: (position: number) => void;
    onUndoStep?: (position: number) => void;
    onTrackDownload?: (position: number) => void;
    onConfirmSuggested?: (position: number) => void;
  } = {},
) {
  return render(
    <TaskStepsList
      steps={steps}
      isPlanned={opts.isPlanned ?? false}
      inProgress={opts.inProgress ?? true}
      onCompleteStep={opts.onCompleteStep ?? vi.fn()}
      onUndoStep={opts.onUndoStep ?? vi.fn()}
      onTrackDownload={opts.onTrackDownload ?? vi.fn()}
      onConfirmSuggested={opts.onConfirmSuggested ?? vi.fn()}
    />,
  );
}

describe('TaskStepsList', () => {
  describe('auto-completion provenance', () => {
    it('renders auto-completion badge and source reason when done with completionMode AUTO', () => {
      renderList([
        makeStep({
          position: 1,
          titleAr: 'استيراد قائمة التلاميذ',
          kind: 'CHECK',
          target: 'students.imported',
          done: true,
          doneOn: '2026-11-25',
          completionMode: StepCompletionMode.AUTO,
          autoSourceRef: 'students.imported',
        }),
      ]);

      expect(screen.getByText('✓ أُنجزت تلقائيًا')).toBeInTheDocument();
      expect(screen.getByText(/المصدر:.*استيراد قائمة التلاميذ/)).toBeInTheDocument();
      expect(screen.queryByText('✓ تحقق تلقائي')).not.toBeInTheDocument();
    });

    it('renders auto-completion badge without source line when autoSourceRef is null', () => {
      renderList([
        makeStep({
          position: 1,
          kind: 'OPEN_ANALYSIS',
          target: 'PAST_SCHOOLING',
          done: true,
          doneOn: '2026-11-25',
          completionMode: StepCompletionMode.AUTO,
          autoSourceRef: null,
        }),
      ]);

      expect(screen.getByText('✓ أُنجزت تلقائيًا')).toBeInTheDocument();
      expect(screen.queryByText(/المصدر:/)).not.toBeInTheDocument();
    });

    it('does not render auto-completion badge for manually completed steps', () => {
      renderList([
        makeStep({
          position: 1,
          done: true,
          doneOn: '2026-11-25',
          completionMode: StepCompletionMode.MANUAL,
          autoSourceRef: null,
        }),
      ]);

      expect(screen.queryByText('✓ أُنجزت تلقائيًا')).not.toBeInTheDocument();
    });
  });

  describe('download tracking', () => {
    it('invokes onTrackDownload when clicking تحميل on an unblocked in-progress DOWNLOAD step', async () => {
      const user = userEvent.setup();
      const onTrackDownload = vi.fn();

      renderList(
        [
          makeStep({
            position: 2,
            titleAr: 'تحميل الاستمارة',
            kind: 'DOWNLOAD',
            target: '/files/form.pdf',
            done: false,
            blocked: false,
          }),
        ],
        { inProgress: true, onTrackDownload },
      );

      await user.click(screen.getByRole('link', { name: 'تحميل' }));
      expect(onTrackDownload).toHaveBeenCalledTimes(1);
      expect(onTrackDownload).toHaveBeenCalledWith(2);
    });

    it('does not invoke onTrackDownload when the DOWNLOAD step is blocked, done, or not inProgress', async () => {
      const user = userEvent.setup();
      const onTrackDownload = vi.fn();

      renderList(
        [
          makeStep({
            position: 1,
            titleAr: 'مقفلة',
            kind: 'DOWNLOAD',
            target: '/files/a.pdf',
            done: false,
            blocked: true,
          }),
          makeStep({
            position: 2,
            titleAr: 'منجزة',
            kind: 'DOWNLOAD',
            target: '/files/b.pdf',
            done: true,
            doneOn: '2026-11-25',
            completionMode: StepCompletionMode.AUTO,
            autoSourceRef: '/files/b.pdf',
          }),
        ],
        { inProgress: true, onTrackDownload },
      );

      const links = screen.getAllByRole('link', { name: 'تحميل' });
      for (const link of links) {
        await user.click(link);
      }
      expect(onTrackDownload).not.toHaveBeenCalled();
    });

    it('does not invoke onTrackDownload when task is not inProgress', async () => {
      const user = userEvent.setup();
      const onTrackDownload = vi.fn();

      renderList(
        [
          makeStep({
            position: 1,
            titleAr: 'متوقفة',
            kind: 'DOWNLOAD',
            target: '/files/c.pdf',
            done: false,
            blocked: false,
          }),
        ],
        { inProgress: false, onTrackDownload },
      );

      await user.click(screen.getByRole('link', { name: 'تحميل' }));
      expect(onTrackDownload).not.toHaveBeenCalled();
    });
  });

  describe('suggested completion on SCREEN_LINK', () => {
    it('renders 1-click confirmation button calling onConfirmSuggested when !done && suggestedDone && SCREEN_LINK', async () => {
      const user = userEvent.setup();
      const onConfirmSuggested = vi.fn();

      renderList(
        [
          makeStep({
            position: 3,
            titleAr: 'إدخال بيانات التلاميذ',
            kind: 'SCREEN_LINK',
            target: '/data/students',
            done: false,
            blocked: false,
            suggestedDone: true,
          }),
        ],
        { inProgress: true, onConfirmSuggested },
      );

      const confirmBtn = screen.getByRole('button', { name: 'تأكيد سريع' });
      await user.click(confirmBtn);

      expect(onConfirmSuggested).toHaveBeenCalledTimes(1);
      expect(onConfirmSuggested).toHaveBeenCalledWith(3);
    });

    it('does not render 1-click confirmation banner when done, blocked, not inProgress, or not suggestedDone', () => {
      renderList(
        [
          makeStep({
            position: 1,
            kind: 'SCREEN_LINK',
            target: '/data/students',
            done: true,
            doneOn: '2026-11-25',
            suggestedDone: true,
          }),
          makeStep({
            position: 2,
            kind: 'SCREEN_LINK',
            target: '/data/classes',
            done: false,
            blocked: true,
            suggestedDone: true,
          }),
          makeStep({
            position: 3,
            kind: 'SCREEN_LINK',
            target: '/data/grades',
            done: false,
            blocked: false,
            suggestedDone: false,
          }),
          makeStep({
            position: 4,
            kind: 'MANUAL',
            done: false,
            blocked: false,
            suggestedDone: true,
          }),
        ],
        { inProgress: true },
      );

      expect(screen.queryByRole('button', { name: 'تأكيد سريع' })).not.toBeInTheDocument();
    });
  });
});
