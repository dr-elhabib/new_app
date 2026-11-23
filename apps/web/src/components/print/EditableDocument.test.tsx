import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DocumentBlock, EditableDocument } from './EditableDocument';

const header = {
  wilaya: 'وهران',
  establishmentName: 'ثانوية تجريبية',
  schoolYearLabel: '2025/2026',
  documentTitle: 'تقرير تجريبي',
};

describe('EditableDocument', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders the document title and children', () => {
    render(
      <EditableDocument header={header}>
        <p>محتوى</p>
      </EditableDocument>,
    );
    expect(screen.getByText('تقرير تجريبي')).toBeInTheDocument();
    expect(screen.getByText('محتوى')).toBeInTheDocument();
  });

  it('puts the header text inside the editable body so all text is editable', () => {
    render(
      <EditableDocument header={header}>
        <p>محتوى</p>
      </EditableDocument>,
    );
    const body = screen.getByTestId('doc-body');
    // The document title and the establishment name are part of the editable region.
    expect(within(body).getByText('تقرير تجريبي')).toBeInTheDocument();
    expect(within(body).getByText('ثانوية تجريبية')).toBeInTheDocument();
  });

  it('keeps the toolbar out of print', () => {
    render(
      <EditableDocument header={header}>
        <p>محتوى</p>
      </EditableDocument>,
    );
    const toolbar = screen.getByTestId('doc-toolbar');
    expect(toolbar).toHaveClass('no-print');
  });

  it('toggles contentEditable on the body when editing', async () => {
    render(
      <EditableDocument header={header}>
        <p>محتوى</p>
      </EditableDocument>,
    );
    const body = screen.getByTestId('doc-body');
    expect(body.getAttribute('contenteditable')).toBe('false');
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    expect(body.getAttribute('contenteditable')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: 'إنهاء التعديل' }));
    expect(body.getAttribute('contenteditable')).toBe('false');
  });

  it('calls window.print when طباعة is clicked', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(
      <EditableDocument header={header}>
        <p>محتوى</p>
      </EditableDocument>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'طباعة' }));
    expect(printSpy).toHaveBeenCalledOnce();
  });

  it('hides a DocumentBlock and keeps it hidden across an edit-mode toggle', async () => {
    render(
      <EditableDocument header={header}>
        <DocumentBlock>
          <table>
            <tbody>
              <tr>
                <td>قسم</td>
              </tr>
            </tbody>
          </table>
        </DocumentBlock>
      </EditableDocument>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    const block = screen.getByTestId('doc-body').querySelector('[data-doc-block]') as HTMLElement;
    await userEvent.click(within(block).getByRole('button', { name: 'إخفاء' }));
    expect(block).toHaveClass('doc-block--hidden');
    await userEvent.click(screen.getByRole('button', { name: 'إنهاء التعديل' }));
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    expect(block).toHaveClass('doc-block--hidden');
  });

  it('reset restores hidden blocks and leaves edit mode', async () => {
    render(
      <EditableDocument header={header}>
        <DocumentBlock>
          <table>
            <tbody>
              <tr>
                <td>قسم</td>
              </tr>
            </tbody>
          </table>
        </DocumentBlock>
      </EditableDocument>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    const body = screen.getByTestId('doc-body');
    await userEvent.click(
      within(body.querySelector('[data-doc-block]') as HTMLElement).getByRole('button', { name: 'إخفاء' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'استرجاع' }));
    expect(body.getAttribute('contenteditable')).toBe('false');
    expect(body.querySelector('.doc-block--hidden')).toBeNull();
    expect(screen.getByRole('button', { name: 'تعديل' })).toBeInTheDocument();
  });

  it('renders and edits with no DocumentBlock present', async () => {
    render(
      <EditableDocument header={header}>
        <p>فقط نص</p>
      </EditableDocument>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    expect(screen.getByTestId('doc-body').getAttribute('contenteditable')).toBe('true');
  });
});
