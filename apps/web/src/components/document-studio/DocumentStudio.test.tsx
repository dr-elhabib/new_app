import type { DocumentEdits, RenderedDocumentView } from '@oriachad/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DocumentStudio } from './DocumentStudio';
import type { DocumentStudioProps } from './types';

const VIEW: RenderedDocumentView = {
  pages: ['<svg id="p1"></svg>'],
  pageSize: { w: 596, h: 842 },
  fields: [{ id: 'title.main', page: 1, x: 100, y: 50, w: 200, h: 16, rich: 'inline' }],
  defaults: { 'title.main': [{ kind: 'p', runs: [{ text: 'العنوان' }] }] },
};

type RenderFn = DocumentStudioProps['renderView'];

const baseProps = (renderView: RenderFn): DocumentStudioProps => ({
  title: 'مستند',
  backHref: '/documents',
  documentKey: 'doc',
  userId: 7,
  sections: [{ id: 'body', label: 'المحتوى' }],
  renderView,
  exportPdf: vi.fn<(edits: DocumentEdits) => Promise<Blob>>(),
});

describe('DocumentStudio', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('says a failed re-render failed, keeps the pages, and retries on demand', async () => {
    const ok = vi.fn<RenderFn>().mockResolvedValue(VIEW);
    const { rerender } = render(<DocumentStudio {...baseProps(ok)} />);
    await screen.findByRole('img', { name: 'الصفحة 1' });

    const failing = vi.fn<RenderFn>().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(VIEW);
    rerender(<DocumentStudio {...baseProps(failing)} />);

    expect(await screen.findByText('تعذر تحديث الصفحات.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'الصفحة 1' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    await waitFor(() => expect(failing).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('تعذر تحديث الصفحات.')).not.toBeInTheDocument());
  });

  it('leaves Ctrl+Z to a text control that has focus', async () => {
    const renderView = vi.fn<RenderFn>().mockResolvedValue(VIEW);
    render(<DocumentStudio {...baseProps(renderView)} />);
    await screen.findByRole('img', { name: 'الصفحة 1' });

    fireEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    fireEvent.click(screen.getByLabelText('المحتوى'));
    await waitFor(() => expect(screen.getByLabelText('المحتوى')).not.toBeChecked());

    const textarea = document.createElement('textarea');
    document.body.appendChild(textarea);
    const event = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true });
    act(() => {
      textarea.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(false);
    expect(screen.getByLabelText('المحتوى')).not.toBeChecked();
    textarea.remove();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true }));
    });
    expect(screen.getByLabelText('المحتوى')).toBeChecked();
  });
});
