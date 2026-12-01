import type { FieldBox } from '@oriachad/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fieldOrder, ReportSidePanel } from './ReportSidePanel';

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

describe('ReportSidePanel', () => {
  it('handles section toggles, jump, restore all, and disables download/print when busy', () => {
    const onToggleSection = vi.fn();
    const onJump = vi.fn();
    const onRestoreAll = vi.fn();
    const onDownload = vi.fn();
    const onPrint = vi.fn();

    const { rerender } = render(
      <ReportSidePanel
        sections={['cover', 'sector']}
        hidden={['cover']}
        changes={[{ id: 'title.main', label: 'العنوان' }]}
        onToggleSection={onToggleSection}
        onJump={onJump}
        onRestoreAll={onRestoreAll}
        onDownload={onDownload}
        onPrint={onPrint}
        busy={false}
      />,
    );

    const coverCheckbox = screen.getByLabelText('الغلاف');
    expect(coverCheckbox).not.toBeChecked();
    fireEvent.click(coverCheckbox);
    expect(onToggleSection).toHaveBeenCalledWith('cover');

    fireEvent.click(screen.getByRole('button', { name: 'العنوان' }));
    expect(onJump).toHaveBeenCalledWith('title.main');

    fireEvent.click(screen.getByRole('button', { name: 'استرجاع الكل' }));
    expect(onRestoreAll).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'تحميل PDF' }));
    expect(onDownload).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'طباعة' }));
    expect(onPrint).toHaveBeenCalledTimes(1);

    rerender(
      <ReportSidePanel
        sections={['cover', 'sector']}
        hidden={[]}
        changes={[]}
        onToggleSection={onToggleSection}
        onJump={onJump}
        onRestoreAll={onRestoreAll}
        onDownload={onDownload}
        onPrint={onPrint}
        busy
      />,
    );
    expect(screen.getByRole('button', { name: 'تحميل PDF' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'طباعة' })).toBeDisabled();
  });
});
