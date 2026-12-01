import type { RenderedReportView } from '@oriachad/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PageCanvas } from './PageCanvas';

const VIEW: RenderedReportView = {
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
  it('renders one img per page and field overlay buttons at RTL positions', () => {
    const onSelect = vi.fn();
    render(
      <PageCanvas
        view={VIEW}
        edited={new Set(['title.main'])}
        activeId={null}
        onSelect={onSelect}
      />,
    );

    const imgs = screen.getAllByRole('img');
    expect(imgs).toHaveLength(2);
    expect(imgs[0]).toHaveAttribute('src', expect.stringContaining('data:image/svg+xml;charset=utf-8,'));

    const titleBtn = screen.getByRole('button', { name: 'العنوان الرئيسي' });
    expect(titleBtn).toHaveAttribute('data-edited', 'true');
    expect(titleBtn.style.insetInlineStart).toBe('296px');
    expect(titleBtn.style.top).toBe('50px');

    fireEvent.click(titleBtn);
    expect(onSelect).toHaveBeenCalledWith('title.main');

    const freeBtn = screen.getByRole('button', { name: 'free.comment' });
    expect(freeBtn).not.toHaveAttribute('data-edited');
  });
});
