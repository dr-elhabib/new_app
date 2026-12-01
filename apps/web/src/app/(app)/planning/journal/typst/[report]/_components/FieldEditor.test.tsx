import type { FieldBox, RichText } from '@oriachad/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldEditor } from './FieldEditor';

const INLINE_FIELD: FieldBox = { id: 'title.main', page: 1, x: 100, y: 50, w: 120, h: 16, rich: 'inline' };
const BLOCK_FIELD: FieldBox = { id: 'free.comment', page: 2, x: 40, y: 100, w: 300, h: 24, rich: 'block' };
const ANCHOR = new DOMRect(100, 100, 120, 20);
const VAL: RichText = [{ kind: 'p', runs: [{ text: 'نص أولي' }] }];

describe('FieldEditor', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('shows list button only for block fields and handles Enter, Esc, Tab, Shift+Tab', () => {
    const onApply = vi.fn();
    const onCancel = vi.fn();
    const onNavigate = vi.fn();
    const onDraft = vi.fn();

    const { rerender } = render(
      <FieldEditor
        field={INLINE_FIELD}
        value={VAL}
        anchor={ANCHOR}
        onDraft={onDraft}
        onApply={onApply}
        onCancel={onCancel}
        onNavigate={onNavigate}
      />,
    );

    expect(screen.queryByRole('button', { name: 'قائمة نقطية' })).not.toBeInTheDocument();

    const textbox = screen.getByRole('textbox', { name: 'محتوى الحقل' });
    fireEvent.keyDown(textbox, { key: 'Enter' });
    expect(onApply).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(textbox, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(textbox, { key: 'Tab' });
    expect(onNavigate).toHaveBeenCalledWith(1);

    fireEvent.keyDown(textbox, { key: 'Tab', shiftKey: true });
    expect(onNavigate).toHaveBeenCalledWith(-1);

    rerender(
      <FieldEditor
        field={BLOCK_FIELD}
        value={VAL}
        anchor={ANCHOR}
        isOverridden
        onDraft={onDraft}
        onApply={onApply}
        onCancel={onCancel}
        onRestore={vi.fn()}
        onNavigate={onNavigate}
      />,
    );
    expect(screen.getByRole('button', { name: 'قائمة نقطية' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'استرجاع القيمة' })).toBeInTheDocument();

    const blockBox = screen.getByRole('textbox', { name: 'محتوى الحقل' });
    fireEvent.input(blockBox);
    expect(onDraft).not.toHaveBeenCalled();
    vi.advanceTimersByTime(150);
    expect(onDraft).toHaveBeenCalledTimes(1);
  });
});
