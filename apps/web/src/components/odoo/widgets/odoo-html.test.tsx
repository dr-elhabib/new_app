import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooHtml } from './OdooHtml';

describe('OdooHtml', () => {
  it('renders contenteditable container with HTML value', () => {
    render(<OdooHtml value="<p>نص تجريبي</p>" />);
    const editor = screen.getByRole('textbox', { name: /محرر نصوص/i });
    expect(editor).toBeInTheDocument();
    expect(editor.innerHTML).toContain('نص تجريبي');
  });

  it('renders formatting toolbar buttons in edit mode', () => {
    render(<OdooHtml value="" />);
    expect(screen.getByRole('button', { name: /غامق/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /مائل/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /قائمة/i })).toBeInTheDocument();
  });

  it('hides toolbar and renders sanitized container in readOnly mode', () => {
    render(<OdooHtml value="<p>نص للقراءة فقط</p>" readOnly />);
    expect(screen.queryByRole('button', { name: /غامق/i })).toBeNull();
    expect(screen.getByText('نص للقراءة فقط')).toBeInTheDocument();
  });

  it('calls onChange on user input', async () => {
    const onChange = vi.fn();
    render(<OdooHtml value="" onChange={onChange} />);
    const editor = screen.getByRole('textbox', { name: /محرر نصوص/i });
    editor.innerHTML = '<p>تحديث</p>';
    fireEvent.input(editor);
    expect(onChange).toHaveBeenCalledWith('<p>تحديث</p>');
  });
});
