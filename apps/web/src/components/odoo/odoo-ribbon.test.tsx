import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OdooRibbon } from './OdooRibbon';

describe('OdooRibbon', () => {
  it('renders ribbon text and default variant', () => {
    render(<OdooRibbon text="مشطوب" />);
    const ribbon = screen.getByText('مشطوب');
    expect(ribbon).toBeInTheDocument();
    expect(ribbon.closest('[data-ribbon]')).not.toBeNull();
  });

  it('renders danger, warning, info, and success variants with correct styling', () => {
    const { rerender } = render(<OdooRibbon text="مشطوب" variant="danger" />);
    expect(screen.getByText('مشطوب').closest('[data-ribbon]')).toHaveClass('bg-red-500');

    rerender(<OdooRibbon text="معيد" variant="warning" />);
    expect(screen.getByText('معيد').closest('[data-ribbon]')).toHaveClass('bg-amber-500');

    rerender(<OdooRibbon text="محول" variant="info" />);
    expect(screen.getByText('محول').closest('[data-ribbon]')).toHaveClass('bg-sky-500');

    rerender(<OdooRibbon text="تم الحل" variant="success" />);
    expect(screen.getByText('تم الحل').closest('[data-ribbon]')).toHaveClass('bg-emerald-500');
  });
});
