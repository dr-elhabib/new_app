import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pathname = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: () => pathname() }));

const { Sidebar } = await import('./sidebar');

const items = [
  { key: 'home', labelAr: 'الرئيسية', href: '/', available: true, group: 'main' as const },
  {
    key: 'students',
    labelAr: 'التلاميذ',
    href: '/students',
    available: true,
    group: 'school' as const,
  },
  {
    key: 'interviews',
    labelAr: 'المقابلات',
    href: '/casework/interviews',
    available: true,
    group: 'casework' as const,
  },
  {
    key: 'documents',
    labelAr: 'الوثائق',
    href: '/soon',
    available: false,
    group: 'school' as const,
  },
];

describe('Sidebar', () => {
  beforeEach(() => pathname.mockReturnValue('/'));

  it('renders a labelled section per group with an icon per item', () => {
    render(<Sidebar items={items} />);
    expect(screen.getByRole('navigation', { name: 'القائمة الرئيسية' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'بيانات المدرسة' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /التلاميذ/ });
    expect(link.querySelector('svg')).not.toBeNull();
    expect(link.querySelector('span')?.className).toMatch(/truncate/);
  });

  it('marks a parent route active for nested pages but keeps "/" exact', () => {
    pathname.mockReturnValue('/students/123');
    render(<Sidebar items={items} />);
    expect(screen.getByRole('link', { name: /التلاميذ/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /الرئيسية/ })).not.toHaveAttribute('aria-current');

    pathname.mockReturnValue('/');
    render(<Sidebar items={items} />);
    expect(screen.getAllByRole('link', { name: /الرئيسية/ })[1]).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('marks unavailable items as arriving soon and gives links a focus ring', () => {
    render(<Sidebar items={items} />);
    const soon = screen.getByRole('link', { name: /الوثائق/ });
    expect(soon).toHaveAttribute('href', '/soon');
    expect(soon.textContent).toContain('قريبًا');
    expect(soon.className).toMatch(/focus-visible:ring-2/);
  });
});
