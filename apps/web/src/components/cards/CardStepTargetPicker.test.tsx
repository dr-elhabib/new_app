import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  AnalysisCode,
  type CardStepKind,
  SCREEN_LINK_OPTIONS,
  STEP_CHECK_OPTIONS,
  StepCheck,
} from '@oriachad/shared';
import { CardStepTargetPicker } from './CardStepTargetPicker';

function ControlledPicker({
  kind,
  initialValue = null,
  onEmit,
}: {
  kind: CardStepKind;
  initialValue?: string | null;
  onEmit: (value: string | null) => void;
}) {
  const [value, setValue] = useState<string | null>(initialValue);
  return (
    <CardStepTargetPicker
      kind={kind}
      value={value}
      onChange={(next) => {
        setValue(next);
        onEmit(next);
      }}
    />
  );
}

describe('CardStepTargetPicker', () => {
  it('renders nothing for MANUAL kind', () => {
    const { container } = render(
      <CardStepTargetPicker kind="MANUAL" value={null} onChange={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders check selector + conditional term selector for CHECK and emits grades.complete?term=T1', async () => {
    const user = userEvent.setup();
    const onEmit = vi.fn();
    render(<ControlledPicker kind="CHECK" onEmit={onEmit} />);

    const checkSelect = screen.getByLabelText('التحقق التلقائي');
    expect(checkSelect).toBeInTheDocument();
    for (const option of STEP_CHECK_OPTIONS) {
      expect(screen.getByRole('option', { name: option.labelAr })).toBeInTheDocument();
    }

    // Term selector is hidden until a check with supportsTerm=true is selected
    expect(screen.queryByLabelText('الفصل الدراسي')).not.toBeInTheDocument();

    // Selecting students.imported keeps term selector hidden
    await user.selectOptions(checkSelect, StepCheck.STUDENTS_IMPORTED);
    expect(onEmit).toHaveBeenLastCalledWith('students.imported');
    expect(screen.queryByLabelText('الفصل الدراسي')).not.toBeInTheDocument();

    // Selecting grades.complete reveals term selector
    await user.selectOptions(checkSelect, StepCheck.GRADES_COMPLETE);
    expect(onEmit).toHaveBeenLastCalledWith('grades.complete');
    const termSelect = screen.getByLabelText('الفصل الدراسي');
    expect(termSelect).toBeInTheDocument();

    // Selecting T1 emits grades.complete?term=T1
    await user.selectOptions(termSelect, 'T1');
    expect(onEmit).toHaveBeenLastCalledWith('grades.complete?term=T1');

    // Switching back to students.imported strips the term and hides term selector
    await user.selectOptions(checkSelect, StepCheck.STUDENTS_IMPORTED);
    expect(onEmit).toHaveBeenLastCalledWith('students.imported');
    expect(screen.queryByLabelText('الفصل الدراسي')).not.toBeInTheDocument();
  });

  it('renders analysis selector + optional term selector for OPEN_ANALYSIS and emits TERM_ANALYSIS?term=T2', async () => {
    const user = userEvent.setup();
    const onEmit = vi.fn();
    render(<ControlledPicker kind="OPEN_ANALYSIS" onEmit={onEmit} />);

    const analysisSelect = screen.getByLabelText('التحليل المطلوب');
    const termSelect = screen.getByLabelText('الفصل الدراسي');
    expect(analysisSelect).toBeInTheDocument();
    expect(termSelect).toBeInTheDocument();

    await user.selectOptions(analysisSelect, AnalysisCode.TERM_ANALYSIS);
    expect(onEmit).toHaveBeenLastCalledWith('TERM_ANALYSIS');

    await user.selectOptions(termSelect, 'T2');
    expect(onEmit).toHaveBeenLastCalledWith('TERM_ANALYSIS?term=T2');

    // Clearing optional term emits bare analysis code
    await user.selectOptions(termSelect, '');
    expect(onEmit).toHaveBeenLastCalledWith('TERM_ANALYSIS');
  });

  it('renders route selector from SCREEN_LINK_OPTIONS for SCREEN_LINK', async () => {
    const user = userEvent.setup();
    const onEmit = vi.fn();
    render(<ControlledPicker kind="SCREEN_LINK" onEmit={onEmit} />);

    const routeSelect = screen.getByLabelText('الشاشة المستهدفة');
    expect(routeSelect).toBeInTheDocument();
    for (const option of SCREEN_LINK_OPTIONS) {
      expect(screen.getByRole('option', { name: option.labelAr })).toBeInTheDocument();
    }

    await user.selectOptions(routeSelect, '/data/grades');
    expect(onEmit).toHaveBeenLastCalledWith('/data/grades');
  });

  it('renders text inputs for DOWNLOAD and LESSON_PLAN', async () => {
    const user = userEvent.setup();
    const onDownloadEmit = vi.fn();
    const { rerender } = render(<ControlledPicker kind="DOWNLOAD" onEmit={onDownloadEmit} />);

    const downloadInput = screen.getByLabelText('ملف التحميل أو الاستمارة');
    await user.type(downloadInput, 'form.pdf');
    expect(onDownloadEmit).toHaveBeenLastCalledWith('form.pdf');

    const onLessonEmit = vi.fn();
    rerender(<CardStepTargetPicker kind="LESSON_PLAN" value={null} onChange={onLessonEmit} />);
    const lessonInput = screen.getByLabelText('موضوع الحصة الإعلامية');
    await user.type(lessonInput, 'أ');
    expect(onLessonEmit).toHaveBeenCalledWith('أ');
  });
});
