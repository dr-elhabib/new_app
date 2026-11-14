import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooBinaryFile } from './OdooBinaryFile';
import { OdooTimePicker } from './OdooTimePicker';

describe('OdooBinaryFile', () => {
  it('displays empty upload prompt when no file attached', () => {
    render(<OdooBinaryFile />);
    expect(screen.getByText(/اختر ملفاً أو اسحبه هنا/i)).toBeInTheDocument();
  });

  it('displays filename, size, and download button when file is attached', async () => {
    const onDownload = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooBinaryFile
        filename="report.pdf"
        sizeBytes={1024 * 500}
        onDownload={onDownload}
      />
    );
    expect(screen.getByText('report.pdf')).toBeInTheDocument();
    expect(screen.getByText(/500.*KB/i)).toBeInTheDocument();

    const downloadBtn = screen.getByRole('button', { name: /تحميل/i });
    await user.click(downloadBtn);
    expect(onDownload).toHaveBeenCalledOnce();
  });

  it('calls onClear when clear button is clicked', async () => {
    const onClear = vi.fn();
    const user = userEvent.setup();
    render(<OdooBinaryFile filename="doc.docx" onClear={onClear} />);
    const clearBtn = screen.getByRole('button', { name: /حذف الملف/i });
    await user.click(clearBtn);
    expect(onClear).toHaveBeenCalledOnce();
  });
});

describe('OdooTimePicker', () => {
  it('renders time input with clock icon', () => {
    render(<OdooTimePicker value="14:30" placeholder="الوقت" />);
    const input = screen.getByPlaceholderText('الوقت') as HTMLInputElement;
    expect(input.value).toBe('14:30');
  });

  it('calls onChange when typing or selecting time', () => {
    const onChange = vi.fn();
    render(<OdooTimePicker value="09:00" onChange={onChange} placeholder="الوقت" />);
    const input = screen.getByPlaceholderText('الوقت');
    fireEvent.change(input, { target: { value: '10:15' } });
    expect(onChange).toHaveBeenCalledWith('10:15');
  });
});
