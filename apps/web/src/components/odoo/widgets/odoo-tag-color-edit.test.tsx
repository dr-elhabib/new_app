import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooTagColorEdit } from './OdooTagColorEdit';

describe('OdooTagColorEdit', () => {
  const sampleTag = { id: 'tag-1', label: 'أولوية عالية', color: 1 };

  it('does not render when isOpen is false', () => {
    render(
      <OdooTagColorEdit
        tag={sampleTag}
        isOpen={false}
        onUpdate={vi.fn()}
        onClose={vi.fn()}
      />
    );
    expect(screen.queryByLabelText(/اسم الوسم/i)).toBeNull();
  });

  it('renders color swatch grid and label input when isOpen is true', () => {
    render(
      <OdooTagColorEdit
        tag={sampleTag}
        isOpen={true}
        onUpdate={vi.fn()}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByLabelText(/اسم الوسم/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('أولوية عالية')).toBeInTheDocument();
    // Swatches exist
    expect(screen.getAllByRole('button', { name: /لون/i }).length).toBeGreaterThan(0);
  });

  it('picking a color swatch calls onUpdate with updated color', () => {
    const onUpdate = vi.fn();
    render(
      <OdooTagColorEdit
        tag={sampleTag}
        isOpen={true}
        onUpdate={onUpdate}
        onClose={vi.fn()}
      />
    );
    // Click color index 2 or button with name containing color
    const colorButtons = screen.getAllByRole('button', { name: /لون/i });
    expect(colorButtons[2]).toBeDefined();
    fireEvent.click(colorButtons[2]!);
    expect(onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tag-1', color: expect.any(Number) })
    );
  });

  it('editing label calls onUpdate on change or blur', async () => {
    const onUpdate = vi.fn();
    render(
      <OdooTagColorEdit
        tag={sampleTag}
        isOpen={true}
        onUpdate={onUpdate}
        onClose={vi.fn()}
      />
    );
    const input = screen.getByLabelText(/اسم الوسم/i);
    fireEvent.change(input, { target: { value: 'مهم جداً' } });
    expect(onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tag-1', label: 'مهم جداً' })
    );
  });

  it('delete action calls onDelete with tag id', () => {
    const onDelete = vi.fn();
    render(
      <OdooTagColorEdit
        tag={sampleTag}
        isOpen={true}
        onUpdate={vi.fn()}
        onDelete={onDelete}
        onClose={vi.fn()}
      />
    );
    const deleteBtn = screen.getByRole('button', { name: /حذف الوسم/i });
    fireEvent.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledWith('tag-1');
  });
});
