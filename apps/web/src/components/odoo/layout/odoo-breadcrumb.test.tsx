import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OdooBreadcrumb } from './OdooBreadcrumb';

describe('OdooBreadcrumb', () => {
  const items = [
    { label: 'الرئيسية', href: '/' },
    { label: 'التلاميذ', href: '/students' },
    { label: 'أحمد بن سالم', active: true },
  ];

  it('renders breadcrumb items in sequence', () => {
    render(<OdooBreadcrumb items={items} />);
    expect(screen.getByRole('navigation', { name: /مسار التنقل/i })).toBeInTheDocument();
    expect(screen.getByText('الرئيسية')).toBeInTheDocument();
    expect(screen.getByText('التلاميذ')).toBeInTheDocument();
    expect(screen.getByText('أحمد بن سالم')).toBeInTheDocument();
  });

  it('renders active item with aria-current="page"', () => {
    render(<OdooBreadcrumb items={items} />);
    const activeItem = screen.getByText('أحمد بن سالم');
    expect(activeItem).toHaveAttribute('aria-current', 'page');
  });
});
