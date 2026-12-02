import type { RenderedDocumentView } from '@oriachad/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PageCanvas } from './PageCanvas';

const VIEW: RenderedDocumentView = {
  pages: ['<svg id="p1"></svg>', '<svg id="p2"></svg>'],
  pageSize: { w: 596, h: 842 },
  fields: [
    { id: 'title.main', page: 1, x: 100, y: 50, w: 200, h: 16, rich: 'inline' },
    { id: 'free.comment', page: 2, x: 40, y: 120, w: 500, h: 24, rich: 'block' },
  ],
  defaults: {
    'title.main': [{ kind: 'p', runs: [{ text: 'العنوان الرئيسي' }] }],
    'free.comment': [{ kind: 'p', runs: [{ text: '' }] }],
  },
};

describe('PageCanvas', () => {
  it('renders A4 pages without hover title tooltips and mounts in-place editor when active', () => {
    const onSelect = vi.fn();
    const onCommit = vi.fn();
    const onCancel = vi.fn();
    const onNavigate = vi.fn();

    const { rerender } = render(
      <PageCanvas
        view={VIEW}
        edited={new Set(['title.main'])}
        overrides={{}}
        activeId={null}
        onSelect={onSelect}
        onCommit={onCommit}
        onCancel={onCancel}
        onNavigate={onNavigate}
      />,
    );

    const imgs = screen.getAllByRole('img');
    expect(imgs).toHaveLength(2);
    expect(screen.getByText('الصفحة 1 من 2')).toBeInTheDocument();

    const titleBtn = screen.getByRole('button', { name: 'العنوان الرئيسي' });
    expect(titleBtn).not.toHaveAttribute('title');
    expect(titleBtn).toHaveAttribute('data-edited', 'true');
    const scale = 794 / 596;
    expect(parseFloat(titleBtn.style.insetInlineStart)).toBeCloseTo((596 - 100 - 200) * scale, 1);
    expect(parseFloat(titleBtn.style.top)).toBeCloseTo(50 * scale, 1);

    fireEvent.click(titleBtn);
    expect(onSelect).toHaveBeenCalledWith('title.main', expect.any(Object));

    rerender(
      <PageCanvas
        view={VIEW}
        edited={new Set(['title.main'])}
        overrides={{}}
        activeId="title.main"
        onSelect={onSelect}
        onCommit={onCommit}
        onCancel={onCancel}
        onNavigate={onNavigate}
      />,
    );

    const editor = screen.getByRole('textbox', { name: 'تحرير title.main' });
    fireEvent.keyDown(editor, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  const renderActive = (activeId: string, view: RenderedDocumentView = VIEW) => {
    const onCommit = vi.fn();
    const props = {
      edited: new Set<string>(),
      overrides: {},
      activeId,
      onSelect: vi.fn(),
      onCommit,
      onCancel: vi.fn(),
      onNavigate: vi.fn(),
    };
    const utils = render(<PageCanvas view={view} {...props} />);
    return { ...utils, onCommit, props };
  };

  /** Puts the caret at the end of the editor's last paragraph, as a click there would. */
  const caretAtEnd = (editor: HTMLElement) => {
    const range = document.createRange();
    range.selectNodeContents(editor.lastElementChild ?? editor);
    range.collapse(false);
    const selection = document.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const pasteEvent = (plain: string, html: string) => ({
    clipboardData: { getData: (type: string) => (type === 'text/plain' ? plain : type === 'text/html' ? html : '') },
  });

  it('pastes into a block field as plain text, one paragraph per line, never inheriting a wrapper <b>', () => {
    const { onCommit } = renderActive('free.comment');
    const editor = screen.getByRole('textbox', { name: 'تحرير free.comment' });
    caretAtEnd(editor);

    fireEvent.paste(
      editor,
      pasteEvent('سطر أول\nسطر ثان', '<b style="font-weight:normal"><p>سطر أول</p><p>سطر ثان</p></b>'),
    );
    fireEvent.blur(editor);

    expect(onCommit).toHaveBeenCalledWith('free.comment', [
      { kind: 'p', runs: [{ text: 'سطر أول' }] },
      { kind: 'p', runs: [{ text: 'سطر ثان' }] },
    ]);
  });

  it('pastes into an inline field as one plain line', () => {
    const { onCommit } = renderActive('title.main');
    const editor = screen.getByRole('textbox', { name: 'تحرير title.main' });
    caretAtEnd(editor);

    fireEvent.paste(editor, pasteEvent(' أ\r\nب', '<b>أ</b><br>ب'));
    fireEvent.blur(editor);

    expect(onCommit).toHaveBeenCalledWith('title.main', [
      { kind: 'p', runs: [{ text: 'العنوان الرئيسي أ ب' }] },
    ]);
  });

  it('keeps the open editor and its unsaved text when the field list shifts', () => {
    const { rerender, props } = renderActive('title.main');
    const editor = screen.getByRole('textbox', { name: 'تحرير title.main' });
    editor.innerHTML = '<p>نص قيد الكتابة</p>';

    const shifted: RenderedDocumentView = {
      ...VIEW,
      fields: [{ id: 'cover.ministry', page: 1, x: 10, y: 10, w: 100, h: 16, rich: 'inline' }, ...VIEW.fields],
    };
    rerender(<PageCanvas view={shifted} {...props} />);

    const after = screen.getByRole('textbox', { name: 'تحرير title.main' });
    expect(after).toBe(editor);
    expect(after.textContent).toBe('نص قيد الكتابة');
  });
});
