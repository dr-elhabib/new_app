import type { FieldBox } from '@oriachad/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fieldOrder, DocumentSidePanel } from './DocumentSidePanel';

describe('fieldOrder', () => {
  it('orders by page asc, y asc (3pt tolerance), and x desc for RTL', () => {
    const fields: FieldBox[] = [
      { id: 'p2', page: 2, x: 100, y: 10, w: 20, h: 10, rich: 'inline' },
      { id: 'row1-left', page: 1, x: 50, y: 21, w: 20, h: 10, rich: 'inline' },
      { id: 'row1-right', page: 1, x: 300, y: 20, w: 20, h: 10, rich: 'inline' },
      { id: 'row2', page: 1, x: 300, y: 40, w: 20, h: 10, rich: 'inline' },
    ];
    expect(fieldOrder(fields)).toEqual(['row1-right', 'row1-left', 'row2', 'p2']);
  });
});

describe('DocumentSidePanel', () => {
  it('supports 3 tabs: sections toggles/scroll, layout, and changes revert/restoreAll', () => {
    const onToggleSection = vi.fn();
    const onSetAllSections = vi.fn();
    const onScrollToSection = vi.fn();
    const onLayoutChange = vi.fn();
    const onJump = vi.fn();
    const onRestore = vi.fn();
    const onRestoreAll = vi.fn();

    render(
      <DocumentSidePanel
        sections={[
          { id: 'cover', label: 'الغلاف' },
          { id: 'sector', label: 'إحصائيات قطاع التدخل' },
        ]}
        hidden={['cover']}
        changes={[{ id: 'title.main', label: 'العنوان', preview: 'عنوان معدل' }]}
        pageCount={4}
        onToggleSection={onToggleSection}
        onSetAllSections={onSetAllSections}
        onScrollToSection={onScrollToSection}
        onLayoutChange={onLayoutChange}
        onJump={onJump}
        onRestore={onRestore}
        onRestoreAll={onRestoreAll}
      />,
    );

    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.getByText('4 صفحات نشطة')).toBeInTheDocument();

    const coverCheckbox = screen.getByLabelText('الغلاف');
    expect(coverCheckbox).not.toBeChecked();
    fireEvent.click(coverCheckbox);
    expect(onToggleSection).toHaveBeenCalledWith('cover');

    fireEvent.click(screen.getByRole('button', { name: 'الغلاف' }));
    expect(onScrollToSection).toHaveBeenCalledWith('cover');

    fireEvent.click(screen.getByRole('tab', { name: /التنسيق/ }));
    fireEvent.click(screen.getByRole('button', { name: 'كبير 12pt' }));
    expect(onLayoutChange).toHaveBeenCalledWith({ fontSizePt: 12 });

    fireEvent.click(screen.getByRole('tab', { name: /التعديلات/ }));
    fireEvent.click(screen.getByRole('button', { name: 'استعادة' }));
    expect(onRestore).toHaveBeenCalledWith('title.main');

    fireEvent.click(screen.getByRole('button', { name: 'استعادة الكل' }));
    expect(onRestoreAll).toHaveBeenCalledTimes(1);
  });
});
