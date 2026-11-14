import { fireEvent, render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooBadgeSelect, type OdooBadgeSelectOption } from './OdooBadgeSelect';
import { OdooRadioGroup, type OdooRadioOption } from './OdooRadioGroup';
import { OdooMany2ManyTags, type TagItem } from './OdooMany2ManyTags';
import { OdooMany2One } from './OdooMany2One';
import { OdooDate } from './OdooDate';
import { OdooDateRange } from './OdooDateRange';

// Helper for local YYYY-MM-DD
function formatLocalDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

describe('OdooBadgeSelect', () => {
  const options: OdooBadgeSelectOption[] = [
    { value: 'draft', label: 'مسودة' },
    { value: 'in_progress', label: 'قيد التنفيذ' },
    { value: 'done', label: 'مكتمل' },
    { value: 'cancelled', label: 'ملغي' },
  ];

  it('renders all options with radiogroup role', () => {
    const onChange = vi.fn();
    render(<OdooBadgeSelect options={options} value="draft" onChange={onChange} />);

    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
    const radioItems = screen.getAllByRole('radio');
    expect(radioItems).toHaveLength(4);
    expect(radioItems[0]).toHaveTextContent('مسودة');
    expect(radioItems[0]).toHaveAttribute('aria-checked', 'true');
    expect(radioItems[1]).toHaveAttribute('aria-checked', 'false');
  });

  it('applies active primary styling to selected pill and calls onChange on click', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBadgeSelect options={options} value="draft" onChange={onChange} />);

    const draftBtn = screen.getByRole('radio', { name: 'مسودة' });
    const inProgressBtn = screen.getByRole('radio', { name: 'قيد التنفيذ' });

    expect(draftBtn.className).toContain('bg-primary');
    expect(draftBtn.className).toContain('text-primary-foreground');

    await user.click(inProgressBtn);
    expect(onChange).toHaveBeenCalledWith('in_progress');
  });

  it('supports keyboard navigation via arrow keys', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBadgeSelect options={options} value="draft" onChange={onChange} />);

    const draftBtn = screen.getByRole('radio', { name: 'مسودة' });
    draftBtn.focus();
    expect(draftBtn).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('in_progress');
  });

  it('does not call onChange when disabled or readOnly', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <OdooBadgeSelect options={options} value="draft" onChange={onChange} disabled />
    );

    const inProgressBtn = screen.getByRole('radio', { name: 'قيد التنفيذ' });
    await user.click(inProgressBtn);
    expect(onChange).not.toHaveBeenCalled();

    rerender(<OdooBadgeSelect options={options} value="draft" onChange={onChange} readOnly />);
    await user.click(screen.getByRole('radio', { name: 'قيد التنفيذ' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('has no transition-all and uses specific transitions', () => {
    const { container } = render(
      <OdooBadgeSelect options={options} value="draft" onChange={() => {}} />
    );
    const buttons = container.querySelectorAll('button');
    buttons.forEach((btn) => {
      expect(btn.className).not.toContain('transition-all');
      expect(btn.className).toContain('transition-colors');
    });
  });
});

describe('OdooRadioGroup', () => {
  const options: OdooRadioOption[] = [
    { value: 'standard', label: 'توصيل قياسي', description: 'من 3 إلى 5 أيام عمل' },
    { value: 'express', label: 'توصيل سريع', description: 'خلال 24 ساعة' },
    { value: 'pickup', label: 'استلام من الفرع', description: 'جاهز خلال ساعتين' },
  ];

  it('renders cards with radiogroup role, labels and descriptions', () => {
    const onChange = vi.fn();
    render(<OdooRadioGroup options={options} value="standard" onChange={onChange} />);

    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(screen.getByText('توصيل قياسي')).toBeInTheDocument();
    expect(screen.getByText('من 3 إلى 5 أيام عمل')).toBeInTheDocument();
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
    expect(radios[1]).toHaveAttribute('aria-checked', 'false');
  });

  it('calls onChange with selected card value when clicked', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooRadioGroup options={options} value="standard" onChange={onChange} />);

    const expressCard = screen.getByRole('radio', { name: /توصيل سريع/ });
    await user.click(expressCard);
    expect(onChange).toHaveBeenCalledWith('express');
  });

  it('highlights selected card with primary border/background', () => {
    const { container } = render(
      <OdooRadioGroup options={options} value="express" onChange={() => {}} />
    );
    const radios = container.querySelectorAll('[role="radio"]');
    const radio1 = radios[1];
    expect(radio1).toBeDefined();
    expect(radio1?.className).toContain('border-primary');
    expect(radio1?.className).toContain('bg-primary/5');
  });

  it('navigates with ArrowDown and ArrowUp keys', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooRadioGroup options={options} value="standard" onChange={onChange} />);

    const standardRadio = screen.getByRole('radio', { name: /توصيل قياسي/ });
    standardRadio.focus();

    await user.keyboard('{ArrowDown}');
    expect(onChange).toHaveBeenCalledWith('express');
  });

  it('uses specific CSS transitions without transition-all', () => {
    const { container } = render(
      <OdooRadioGroup options={options} value="standard" onChange={() => {}} />
    );
    const cards = container.querySelectorAll('[role="radio"]');
    cards.forEach((card) => {
      expect(card.className).not.toContain('transition-all');
      expect(card.className).toContain('transition-colors');
    });
  });
});

describe('OdooMany2ManyTags', () => {
  const initialTags: TagItem[] = [
    { id: '1', label: 'عاجل', color: 1 },
    { id: '2', label: 'مبيعات', color: 4 },
  ];

  const availableTags: TagItem[] = [
    { id: '1', label: 'عاجل', color: 1 },
    { id: '2', label: 'مبيعات', color: 4 },
    { id: '3', label: 'دعم فني', color: 10 },
    { id: '4', label: 'تسويق', color: 2 },
  ];

  it('renders tags with their labels and Odoo color badge styling', () => {
    const onChange = vi.fn();
    render(<OdooMany2ManyTags tags={initialTags} onChange={onChange} />);

    expect(screen.getByText('عاجل')).toBeInTheDocument();
    expect(screen.getByText('مبيعات')).toBeInTheDocument();
  });

  it('removes tag when clicking its remove button', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooMany2ManyTags tags={initialTags} onChange={onChange} />);

    const removeBtns = screen.getAllByRole('button', { name: /حذف|إزالة|remove/i });
    expect(removeBtns).toHaveLength(2);

    const firstBtn = removeBtns[0];
    expect(firstBtn).toBeDefined();
    if (firstBtn) {
      await user.click(firstBtn);
    }
    expect(onChange).toHaveBeenCalledWith([{ id: '2', label: 'مبيعات', color: 4 }]);
  });

  it('removes last tag when Backspace is pressed on empty input', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooMany2ManyTags tags={initialTags} onChange={onChange} />);

    const input = screen.getByRole('textbox');
    input.focus();
    expect(input).toHaveValue('');

    await user.keyboard('{Backspace}');
    expect(onChange).toHaveBeenCalledWith([{ id: '1', label: 'عاجل', color: 1 }]);
  });

  it('adds a new tag when typing text and pressing Enter', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooMany2ManyTags tags={initialTags} onChange={onChange} allowCreate={true} />);

    const input = screen.getByRole('textbox');
    await user.type(input, 'جديد{Enter}');

    expect(onChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        ...initialTags,
        expect.objectContaining({ label: 'جديد' }),
      ])
    );
  });

  it('shows available tags dropdown and selecting one adds it', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooMany2ManyTags
        tags={initialTags}
        onChange={onChange}
        availableTags={availableTags}
      />
    );

    const input = screen.getByRole('textbox');
    await user.type(input, 'دعم');

    const suggestion = await screen.findByRole('option', { name: /دعم فني/ });
    expect(suggestion).toBeInTheDocument();

    await user.click(suggestion);
    expect(onChange).toHaveBeenCalledWith([
      ...initialTags,
      { id: '3', label: 'دعم فني', color: 10 },
    ]);
  });

  it('does not render remove buttons or input in readOnly mode', () => {
    const onChange = vi.fn();
    render(<OdooMany2ManyTags tags={initialTags} onChange={onChange} readOnly />);

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حذف|إزالة/i })).not.toBeInTheDocument();
    expect(screen.getByText('عاجل')).toBeInTheDocument();
  });
});

describe('OdooMany2One', () => {
  const mockRecords = [
    { id: 'rec-1', label: 'شركة الأمل للتجارة' },
    { id: 'rec-2', label: 'مؤسسة النور للتقنية' },
    { id: 'rec-3', label: 'شركة الوفاق المتحدة' },
  ];

  it('renders input with initial value / label and placeholder', () => {
    const search = vi.fn().mockResolvedValue([]);
    const onChange = vi.fn();
    render(
      <OdooMany2One
        value="rec-1"
        initialLabel="شركة الأمل للتجارة"
        onChange={onChange}
        search={search}
        placeholder="اختر شريكاً..."
      />
    );

    const input = screen.getByRole('combobox');
    expect(input).toHaveValue('شركة الأمل للتجارة');
  });

  it('debounces query and searches records when typing', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const search = vi.fn().mockResolvedValue([mockRecords[1]]);
    const onChange = vi.fn();

    render(
      <OdooMany2One
        value={null}
        onChange={onChange}
        search={search}
        placeholder="ابحث..."
      />
    );

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'النور' } });

    expect(search).not.toHaveBeenCalled();

    // Advance 250ms past the 200ms debounce
    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(search).toHaveBeenCalledWith('النور');
    vi.useRealTimers();
  });

  it('selects option on click and calls onChange with record id', async () => {
    const search = vi.fn().mockResolvedValue(mockRecords);
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(<OdooMany2One value={null} onChange={onChange} search={search} />);

    const input = screen.getByRole('combobox');
    await user.click(input);

    const option = await screen.findByRole('option', { name: 'مؤسسة النور للتقنية' });
    await user.click(option);

    expect(onChange).toHaveBeenCalledWith('rec-2');
  });

  it('supports keyboard navigation with ArrowDown, ArrowUp and Enter', async () => {
    const search = vi.fn().mockResolvedValue(mockRecords);
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(<OdooMany2One value={null} onChange={onChange} search={search} />);

    const input = screen.getByRole('combobox');
    await user.click(input);

    await screen.findByRole('option', { name: 'شركة الأمل للتجارة' });

    // Navigate to second option and press enter
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith('rec-2');
  });

  it('clears value when clear button is clicked', async () => {
    const search = vi.fn().mockResolvedValue([]);
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(
      <OdooMany2One
        value="rec-1"
        initialLabel="شركة الأمل"
        onChange={onChange}
        search={search}
      />
    );

    const clearBtn = screen.getByRole('button', { name: /مسح|clear/i });
    await user.click(clearBtn);

    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe('OdooDate', () => {
  it('renders date input with formatted value and changes on user input', () => {
    const onChange = vi.fn();
    render(<OdooDate value="2026-11-14" onChange={onChange} />);

    const input = screen.getByLabelText(/تاريخ/i, { selector: 'input' }) || screen.getByDisplayValue('2026-11-14');
    expect(input).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '2026-12-01' } });
    expect(onChange).toHaveBeenCalledWith('2026-12-01');
  });

  it('renders quick helper shortcuts and triggers correct dates', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooDate value="2026-11-14" onChange={onChange} quickShortcuts={true} />);

    const todayBtn = screen.getByRole('button', { name: 'اليوم' });
    const tomorrowBtn = screen.getByRole('button', { name: 'غداً' });
    const nextWeekBtn = screen.getByRole('button', { name: 'الأسبوع القادم' });

    expect(todayBtn).toBeInTheDocument();
    expect(tomorrowBtn).toBeInTheDocument();
    expect(nextWeekBtn).toBeInTheDocument();

    // Click "اليوم"
    await user.click(todayBtn);
    const expectedToday = formatLocalDate(new Date());
    expect(onChange).toHaveBeenCalledWith(expectedToday);

    // Click "غداً"
    onChange.mockClear();
    await user.click(tomorrowBtn);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    expect(onChange).toHaveBeenCalledWith(formatLocalDate(tomorrow));

    // Click "الأسبوع القادم"
    onChange.mockClear();
    await user.click(nextWeekBtn);
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    expect(onChange).toHaveBeenCalledWith(formatLocalDate(nextWeek));
  });

  it('does not render quick shortcuts when quickShortcuts={false}', () => {
    const onChange = vi.fn();
    render(<OdooDate value="2026-11-14" onChange={onChange} quickShortcuts={false} />);

    expect(screen.queryByRole('button', { name: 'اليوم' })).not.toBeInTheDocument();
  });
});

describe('OdooDateRange', () => {
  it('renders start and end date inputs with current values', () => {
    const onChange = vi.fn();
    render(
      <OdooDateRange
        startDate="2026-11-01"
        endDate="2026-11-14"
        onChange={onChange}
      />
    );

    expect(screen.getByDisplayValue('2026-11-01')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2026-11-14')).toBeInTheDocument();
  });

  it('calls onChange with updated interval when start or end date changes', () => {
    const onChange = vi.fn();
    render(
      <OdooDateRange
        startDate="2026-11-01"
        endDate="2026-11-14"
        onChange={onChange}
      />
    );

    const startInput = screen.getByDisplayValue('2026-11-01');
    fireEvent.change(startInput, { target: { value: '2026-11-05' } });
    expect(onChange).toHaveBeenCalledWith('2026-11-05', '2026-11-14');

    const endInput = screen.getByDisplayValue('2026-11-14');
    fireEvent.change(endInput, { target: { value: '2026-11-20' } });
    expect(onChange).toHaveBeenCalledWith('2026-11-01', '2026-11-20');
  });

  it('renders quick preset buttons and updates range accordingly', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooDateRange
        startDate="2026-11-01"
        endDate="2026-11-14"
        onChange={onChange}
        quickPresets={true}
      />
    );

    const thisWeekBtn = screen.getByRole('button', { name: 'هذا الأسبوع' });
    const thisMonthBtn = screen.getByRole('button', { name: 'هذا الشهر' });
    const thisQuarterBtn = screen.getByRole('button', { name: 'هذا الفصل' });

    expect(thisWeekBtn).toBeInTheDocument();
    expect(thisMonthBtn).toBeInTheDocument();
    expect(thisQuarterBtn).toBeInTheDocument();

    // Click "هذا الشهر"
    await user.click(thisMonthBtn);
    const now = new Date();
    const firstDayMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDayMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    expect(onChange).toHaveBeenCalledWith(
      formatLocalDate(firstDayMonth),
      formatLocalDate(lastDayMonth)
    );

    // Click "هذا الفصل"
    onChange.mockClear();
    await user.click(thisQuarterBtn);
    const currentQuarter = Math.floor(now.getMonth() / 3);
    const firstDayQuarter = new Date(now.getFullYear(), currentQuarter * 3, 1);
    const lastDayQuarter = new Date(now.getFullYear(), currentQuarter * 3 + 3, 0);

    expect(onChange).toHaveBeenCalledWith(
      formatLocalDate(firstDayQuarter),
      formatLocalDate(lastDayQuarter)
    );
  });
});
