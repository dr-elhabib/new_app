import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormField } from './form-field';

describe('FormField', () => {
  it('shows required marker, trailing node, and error', () => {
    render(
      <FormField label="تاريخ الميلاد" htmlFor="d" required error="مطلوب" trailing={<span>16 سنة</span>}>
        <input id="d" aria-label="d" />
      </FormField>,
    );
    expect(screen.getByText('تاريخ الميلاد')).toBeInTheDocument();
    expect(screen.getByText('*')).toBeInTheDocument();
    expect(screen.getByText('16 سنة')).toBeInTheDocument();
    expect(screen.getByText('مطلوب')).toBeInTheDocument();
  });

  it('renders helper text and no error when none given', () => {
    render(
      <FormField label="الاسم" helper="اسم التلميذ">
        <input aria-label="n" />
      </FormField>,
    );
    expect(screen.getByText('اسم التلميذ')).toBeInTheDocument();
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });
});
