import { fireEvent, render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { OdooBooleanToggle } from './OdooBooleanToggle';
import { OdooPriority } from './OdooPriority';
import { OdooColorPicker, ODOO_COLORS } from './OdooColorPicker';
import { OdooCopyButton } from './OdooCopyButton';

describe('OdooBooleanToggle', () => {
  it('renders switch with correct role and unchecked state', () => {
    const onChange = vi.fn();
    render(<OdooBooleanToggle checked={false} onChange={onChange} />);

    const toggle = screen.getByRole('switch');
    expect(toggle).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  it('renders checked state and calls onChange with false when clicked', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBooleanToggle checked={true} onChange={onChange} />);

    const toggle = screen.getByRole('switch');
    expect(toggle).toHaveAttribute('aria-checked', 'true');

    await user.click(toggle);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('calls onChange with true when clicked from unchecked state', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBooleanToggle checked={false} onChange={onChange} />);

    const toggle = screen.getByRole('switch');
    await user.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('toggles on Space and Enter keyboard keys', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBooleanToggle checked={false} onChange={onChange} />);

    const toggle = screen.getByRole('switch');
    toggle.focus();
    expect(toggle).toHaveFocus();

    await user.keyboard(' ');
    expect(onChange).toHaveBeenCalledWith(true);

    onChange.mockClear();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('renders label and clicking label triggers onChange', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBooleanToggle checked={false} onChange={onChange} label="نشط" />);

    const label = screen.getByText('نشط');
    expect(label).toBeInTheDocument();

    await user.click(label);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('does not call onChange when disabled', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBooleanToggle checked={false} onChange={onChange} disabled label="معطل" />);

    const toggle = screen.getByRole('switch');
    expect(toggle).toBeDisabled();

    await user.click(toggle);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('uses specific CSS transitions and no transition-all', () => {
    const { container } = render(<OdooBooleanToggle checked={false} onChange={() => {}} />);
    const button = container.querySelector('button');
    const thumb = button?.querySelector('span');

    expect(button?.className).not.toContain('transition-all');
    expect(thumb?.className).not.toContain('transition-all');
    expect(button?.className).toContain('transition-colors');
    expect(thumb?.className).toContain('transition-transform');
  });

  it('supports RTL thumb positioning classes', () => {
    const { container } = render(<OdooBooleanToggle checked={true} onChange={() => {}} />);
    const thumb = container.querySelector('button > span');
    expect(thumb?.className).toContain('rtl:-translate-x-4');
  });
});

describe('OdooPriority', () => {
  it('renders with default 3 stars and radiogroup role', () => {
    render(<OdooPriority value={0} />);

    const group = screen.getByRole('radiogroup');
    expect(group).toBeInTheDocument();

    const stars = screen.getAllByRole('radio');
    expect(stars).toHaveLength(3);
  });

  it('renders custom maxStars count', () => {
    render(<OdooPriority value={0} maxStars={5} />);
    const stars = screen.getAllByRole('radio');
    expect(stars).toHaveLength(5);
  });

  it('highlights the active stars based on value', () => {
    const { container } = render(<OdooPriority value={2} maxStars={3} />);
    const stars = screen.getAllByRole('radio');

    expect(stars[0]).toHaveAttribute('aria-checked', 'false');
    expect(stars[1]).toHaveAttribute('aria-checked', 'true');
    expect(stars[2]).toHaveAttribute('aria-checked', 'false');

    // The first 2 star icons should have amber fill class
    const svgs = container.querySelectorAll('svg');
    expect(svgs[0]!.className.baseVal || svgs[0]!.className).toContain('fill-amber-400');
    expect(svgs[1]!.className.baseVal || svgs[1]!.className).toContain('fill-amber-400');
    expect(svgs[2]!.className.baseVal || svgs[2]!.className).not.toContain('fill-amber-400');
  });

  it('calls onChange when clicking a star', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooPriority value={1} maxStars={3} onChange={onChange} />);

    const stars = screen.getAllByRole('radio');
    await user.click(stars[2]!); // 3rd star
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it('toggles off (sets to 0) when clicking currently active star', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooPriority value={2} maxStars={3} onChange={onChange} />);

    const stars = screen.getAllByRole('radio');
    await user.click(stars[1]!); // 2nd star
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it('highlights stars on mouse hover and resets on mouse leave', () => {
    const { container } = render(<OdooPriority value={1} maxStars={3} />);
    const stars = screen.getAllByRole('radio');

    fireEvent.mouseEnter(stars[2]!); // hover over 3rd star
    const svgsAfterHover = container.querySelectorAll('svg');
    expect(svgsAfterHover[2]!.className.baseVal || svgsAfterHover[2]!.className).toContain('fill-amber-400');

    fireEvent.mouseLeave(container.querySelector('[role="radiogroup"]')!);
    const svgsAfterLeave = container.querySelectorAll('svg');
    expect(svgsAfterLeave[2]!.className.baseVal || svgsAfterLeave[2]!.className).not.toContain('fill-amber-400');
  });

  it('does not trigger onChange when readOnly', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooPriority value={1} maxStars={3} onChange={onChange} readOnly />);

    const stars = screen.getAllByRole('radio');
    await user.click(stars[2]!);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('supports keyboard navigation via ArrowRight and ArrowLeft', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooPriority value={1} maxStars={3} onChange={onChange} />);

    const stars = screen.getAllByRole('radio');
    stars[0]!.focus();

    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith(2);

    onChange.mockClear();
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenCalledWith(0);
  });
});

describe('OdooColorPicker', () => {
  it('renders all 12 Odoo pastel colors', () => {
    render(<OdooColorPicker selectedColor={0} onSelect={() => {}} />);

    const swatches = screen.getAllByRole('radio');
    expect(swatches).toHaveLength(12);
    expect(ODOO_COLORS).toHaveLength(12);
  });

  it('indicates the selected color with aria-checked and checkmark icon', () => {
    render(<OdooColorPicker selectedColor={4} onSelect={() => {}} />);

    const swatches = screen.getAllByRole('radio');
    expect(swatches[4]).toHaveAttribute('aria-checked', 'true');
    expect(swatches[0]).toHaveAttribute('aria-checked', 'false');

    // Selected swatch has check icon
    expect(swatches[4]!.querySelector('svg')).toBeInTheDocument();
  });

  it('calls onSelect with color index when a swatch is clicked', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<OdooColorPicker selectedColor={0} onSelect={onSelect} />);

    const swatches = screen.getAllByRole('radio');
    await user.click(swatches[7]!);
    expect(onSelect).toHaveBeenCalledWith(7);
  });

  it('does not call onSelect when disabled or readOnly', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<OdooColorPicker selectedColor={0} onSelect={onSelect} disabled />);

    const swatches = screen.getAllByRole('radio');
    await user.click(swatches[3]!);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('navigates swatches using arrow keys and selects with Space', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<OdooColorPicker selectedColor={0} onSelect={onSelect} />);

    const swatches = screen.getAllByRole('radio');
    swatches[0]!.focus();

    await user.keyboard('{ArrowRight}');
    expect(swatches[1]).toHaveFocus();

    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledWith(1);
  });
});

describe('OdooCopyButton', () => {
  let writeTextMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: writeTextMock,
      },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders copy button with default copy icon and optional label', () => {
    render(<OdooCopyButton text="كود-123" label="نسخ" />);
    expect(screen.getByRole('button', { name: /نسخ/ })).toBeInTheDocument();
  });

  it('copies text to clipboard and shows feedback "تم النسخ!"', async () => {
    render(<OdooCopyButton text="قيمة للاختبار" label="نسخ" />);
    const button = screen.getByRole('button');

    await act(async () => {
      fireEvent.click(button);
    });

    expect(writeTextMock).toHaveBeenCalledWith('قيمة للاختبار');
    expect(screen.getByText('تم النسخ!')).toBeInTheDocument();

    // After 2000ms timeout, reverts back to original label
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.queryByText('تم النسخ!')).toBeNull();
    expect(screen.getByText('نسخ')).toBeInTheDocument();
  });

  it('works in icon-only mode when no label is provided', async () => {
    render(<OdooCopyButton text="رمز-456" />);
    const button = screen.getByRole('button');

    expect(button).toHaveAttribute('aria-label', 'نسخ إلى الحافظة');

    await act(async () => {
      fireEvent.click(button);
    });

    expect(writeTextMock).toHaveBeenCalledWith('رمز-456');
    expect(button).toHaveAttribute('aria-label', 'تم النسخ!');
  });
});
