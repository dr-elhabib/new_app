import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooHandle } from './OdooHandle';
import { OdooOne2ManyList } from './OdooOne2ManyList';

describe('OdooHandle', () => {
  it('renders draggable handle icon with keyboard accessibility', async () => {
    const onMoveUp = vi.fn();
    const onMoveDown = vi.fn();
    const user = userEvent.setup();
    render(<OdooHandle onMoveUp={onMoveUp} onMoveDown={onMoveDown} />);
    const button = screen.getByRole('button', { name: /إعادة ترتيب/i });
    expect(button).toBeInTheDocument();

    await user.click(button);
    await user.keyboard('{ArrowUp}');
    expect(onMoveUp).toHaveBeenCalled();
    await user.keyboard('{ArrowDown}');
    expect(onMoveDown).toHaveBeenCalled();
  });
});

describe('OdooOne2ManyList', () => {
  const columns = [
    { key: 'name', label: 'الاسم', type: 'text' as const },
    { key: 'amount', label: 'العدد', type: 'number' as const },
  ];

  it('renders rows and adds a new line on button click', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooOne2ManyList
        columns={columns}
        rows={[]}
        onChange={onChange}
        onAdd={() => ({ id: 'new-1', name: '', amount: 0 })}
      />
    );
    const addBtn = screen.getByRole('button', { name: /إضافة سطر/i });
    await user.click(addBtn);
    expect(onChange).toHaveBeenCalledWith([{ id: 'new-1', name: '', amount: 0 }]);
  });

  it('deletes a row on trash icon click maintaining other rows', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const rows = [
      { id: '1', name: 'سطر 1', amount: 10 },
      { id: '2', name: 'سطر 2', amount: 20 },
    ];
    render(
      <OdooOne2ManyList columns={columns} rows={rows} onChange={onChange} />
    );
    const deleteButtons = screen.getAllByRole('button', { name: /حذف السطر/i });
    await user.click(deleteButtons[0]!);
    expect(onChange).toHaveBeenCalledWith([{ id: '2', name: 'سطر 2', amount: 20 }]);
  });

  it('switches to inline cell editing and calls onChange on blur/change', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const rows = [{ id: '1', name: 'قيمة قديمة', amount: 5 }];
    render(
      <OdooOne2ManyList columns={columns} rows={rows} onChange={onChange} />
    );
    const cell = screen.getByText('قيمة قديمة');
    await user.click(cell);
    const input = screen.getByDisplayValue('قيمة قديمة');
    await user.clear(input);
    await user.type(input, 'قيمة جديدة');
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith([{ id: '1', name: 'قيمة جديدة', amount: 5 }]);
  });
});
