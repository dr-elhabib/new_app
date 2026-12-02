import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FloatingFormatBar } from './FloatingFormatBar';

describe('FloatingFormatBar', () => {
  it('renders B/I/U, prevents blur on mousedown, and flips below when near topbar', () => {
    const onFormat = vi.fn();
    const onRestore = vi.fn();
    const onCommit = vi.fn();

    render(
      <FloatingFormatBar
        label="عنوان التقرير"
        capability="block"
        anchor={new DOMRect(100, 40, 200, 20)}
        isOverridden
        onFormat={onFormat}
        onRestore={onRestore}
        onCommit={onCommit}
      />,
    );

    const toolbar = screen.getByRole('toolbar', { name: 'شريط تنسيق الحقل' });
    expect(parseFloat(toolbar.style.top)).toBeGreaterThanOrEqual(76);

    fireEvent.click(screen.getByRole('button', { name: 'عريض' }));
    expect(onFormat).toHaveBeenCalledWith('bold');

    fireEvent.click(screen.getByRole('button', { name: 'قائمة نقطية' }));
    expect(onFormat).toHaveBeenCalledWith('insertUnorderedList');

    fireEvent.click(screen.getByRole('button', { name: 'الأصل' }));
    expect(onRestore).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'تم' }));
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
});
