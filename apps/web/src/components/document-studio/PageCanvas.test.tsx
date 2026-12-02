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
});
