import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OdooConfirmDialog } from './OdooConfirmDialog';
import { OdooFileViewer } from './OdooFileViewer';

describe('OdooConfirmDialog', () => {
  it('renders title, description, and action buttons when open', () => {
    render(
      <OdooConfirmDialog
        open={true}
        onOpenChange={vi.fn()}
        title="تأكيد الحذف"
        description="هل أنت متأكد من رغبتك في حذف هذا العنصر؟"
        confirmLabel="حذف نهائي"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByText('تأكيد الحذف')).toBeInTheDocument();
    expect(
      screen.getByText('هل أنت متأكد من رغبتك في حذف هذا العنصر؟')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حذف نهائي' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تراجع' })).toBeInTheDocument();
  });

  it('triggers onConfirm and closes when confirm button clicked', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <OdooConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        title="تأكيد الإجراء"
        description="يرجى التأكيد للمتابعة"
        onConfirm={onConfirm}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'تأكيد' }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('triggers onOpenChange(false) when cancel button clicked', () => {
    const onOpenChange = vi.fn();
    render(
      <OdooConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        title="تأكيد"
        description="وصف"
        onConfirm={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('OdooFileViewer', () => {
  it('renders image preview and download button when open with image fileType', () => {
    const onDownload = vi.fn();
    render(
      <OdooFileViewer
        open={true}
        onOpenChange={vi.fn()}
        fileUrl="https://example.com/invoice.png"
        fileName="invoice.png"
        fileType="image"
        onDownload={onDownload}
      />
    );

    expect(screen.getByText('invoice.png')).toBeInTheDocument();
    const img = screen.getByRole('img', { name: 'invoice.png' });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'https://example.com/invoice.png');

    const downloadBtn = screen.getByRole('button', { name: /تحميل/i });
    fireEvent.click(downloadBtn);
    expect(onDownload).toHaveBeenCalled();
  });

  it('renders iframe for pdf fileType', () => {
    render(
      <OdooFileViewer
        open={true}
        onOpenChange={vi.fn()}
        fileUrl="https://example.com/contract.pdf"
        fileName="contract.pdf"
        fileType="pdf"
      />
    );

    expect(screen.getByTitle('contract.pdf')).toBeInTheDocument();
  });
});
