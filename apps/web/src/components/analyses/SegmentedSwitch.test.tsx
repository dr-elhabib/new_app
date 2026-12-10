import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedSwitch } from './SegmentedSwitch';

describe('SegmentedSwitch', () => {
  it('aria-pressed follows the value, and a click calls onChange with the key', () => {
    const onChange = vi.fn();
    render(
      <SegmentedSwitch
        value="T1"
        options={[
          { key: 'T1', label: 'الفصل الأول' },
          { key: 'T1T2', label: 'الفصلان الأول والثاني' },
        ]}
        onChange={onChange}
        ariaLabel="اختيار المحطة"
      />,
    );

    const btn1 = screen.getByRole('button', { name: 'الفصل الأول' });
    const btn2 = screen.getByRole('button', { name: 'الفصلان الأول والثاني' });
    expect(btn1).toHaveAttribute('aria-pressed', 'true');
    expect(btn2).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(btn2);
    expect(onChange).toHaveBeenCalledWith('T1T2');
  });
});
