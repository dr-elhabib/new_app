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

  it('re-measures the format bar anchor on scroll, resize, zoom, and after Tab smooth scroll settles', async () => {
    const twoFieldsView: RenderedDocumentView = {
      ...VIEW,
      fields: [
        { id: 'title.main', page: 1, x: 100, y: 50, w: 200, h: 16, rich: 'inline' },
        { id: 'body.text', page: 1, x: 100, y: 250, w: 200, h: 16, rich: 'inline' },
      ],
      defaults: {
        'title.main': [{ kind: 'p', runs: [{ text: 'العنوان' }] }],
        'body.text': [{ kind: 'p', runs: [{ text: 'النص' }] }],
      },
    };
    const renderView = vi.fn<RenderFn>().mockResolvedValue(twoFieldsView);
    render(<DocumentStudio {...baseProps(renderView)} />);
    await screen.findByRole('img', { name: 'الصفحة 1' });

    fireEvent.click(screen.getByRole('button', { name: 'تعديل' }));

    const fieldBtn = screen.getByRole('button', { name: 'العنوان' });
    fieldBtn.getBoundingClientRect = () => new DOMRect(300, 400, 200, 24);
    fireEvent.click(fieldBtn);

    const toolbar = await screen.findByRole('toolbar', { name: 'شريط تنسيق الحقل' });
    // Anchor at top=400 -> fits above: 400 - 44 - 10 = 346
    expect(toolbar).toHaveStyle({ top: '346px' });

    // Active editor replaces button; simulate stage scroll moving it to top=500
    const editor = screen.getByRole('textbox', { name: 'تحرير title.main' });
    let currentTop = 500;
    editor.getBoundingClientRect = () => new DOMRect(300, currentTop, 200, 24);

    const stage = editor.closest('.overflow-auto')!;
    fireEvent.scroll(stage);
    await waitFor(() => expect(toolbar).toHaveStyle({ top: '446px' }));

    // Simulate window resize moving it to top=600
    currentTop = 600;
    fireEvent(window, new Event('resize'));
    await waitFor(() => expect(toolbar).toHaveStyle({ top: '546px' }));

    // Simulate zoom change moving it to top=520
    currentTop = 520;
    fireEvent.click(screen.getByRole('button', { name: 'تكبير' }));
    await waitFor(() => expect(toolbar).toHaveStyle({ top: '466px' }));

    // Simulate Tab navigation to next field with smooth scroll settling
    const secondBtn = screen.getByRole('button', { name: 'النص' });
    let secondTop = 700;
    secondBtn.scrollIntoView = vi.fn();
    secondBtn.getBoundingClientRect = () => new DOMRect(300, secondTop, 200, 24);

    fireEvent.keyDown(editor, { key: 'Tab' });
    const secondEditor = await screen.findByRole('textbox', { name: 'تحرير body.text' });
    secondEditor.getBoundingClientRect = () => new DOMRect(300, secondTop, 200, 24);

    // Smooth scroll settles at top=300
    secondTop = 300;
    fireEvent(stage, new Event('scrollend'));
    await waitFor(() => expect(screen.getByRole('toolbar', { name: 'شريط تنسيق الحقل' })).toHaveStyle({ top: '246px' }));
  });

  it('lists style-only changes in the changes tab and allows restoring them from the format bar', async () => {
    const renderView = vi.fn<RenderFn>().mockResolvedValue(VIEW);
    render(<DocumentStudio {...baseProps(renderView)} />);
    await screen.findByRole('img', { name: 'الصفحة 1' });

    fireEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    fireEvent.click(screen.getByRole('button', { name: 'العنوان' }));

    const toolbar = await screen.findByRole('toolbar', { name: 'شريط تنسيق الحقل' });
    expect(toolbar.querySelector('button')?.textContent).not.toBe('الأصل');
    expect(screen.queryByRole('button', { name: 'الأصل' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'توسيط' }));

    // Restore button appears on the format bar for a style-only change
    const restoreBtn = await screen.findByRole('button', { name: 'الأصل' });

    // Changes tab lists the style-only change
    fireEvent.click(screen.getByRole('tab', { name: /التعديلات/ }));
    expect(screen.getByRole('button', { name: /العنوان/ })).toBeInTheDocument();

    // Clicking Restore from the bar clears the style-only change
    fireEvent.click(restoreBtn);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'الأصل' })).not.toBeInTheDocument());
    expect(screen.getByRole('tab', { name: /التعديلات/ })).toHaveTextContent('0');
  });

  it('closes the tab when the back button is clicked', async () => {
    const closeSpy = vi.spyOn(window, 'close').mockImplementation(() => {});
    const renderView = vi.fn<RenderFn>().mockResolvedValue(VIEW);
    render(<DocumentStudio {...baseProps(renderView)} />);
    await screen.findByRole('img', { name: 'الصفحة 1' });

    fireEvent.click(screen.getByRole('link', { name: 'العودة' }));
    expect(closeSpy).toHaveBeenCalledTimes(1);
    closeSpy.mockRestore();
  });
});
