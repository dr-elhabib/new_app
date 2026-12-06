import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pathname = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: () => pathname() }));

const { Sidebar } = await import('./sidebar');

const items = [
  { key: 'home', labelAr: 'الرئيسية', href: '/', available: true, group: 'main' as const },
  {
    key: 'students',
    labelAr: 'التلاميذ',
    href: '/data/students',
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

  it('renders top-level main items directly without accordion header', () => {
    render(<Sidebar items={items} />);
    expect(screen.getByRole('navigation', { name: 'القائمة الرئيسية' })).toBeInTheDocument();
    const homeLink = screen.getByRole('link', { name: /الرئيسية/ });
    expect(homeLink).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /الرئيسية/ })).not.toBeInTheDocument();
  });

  it('renders group headers collapsed initially and toggles on click while keeping controlled list in DOM', async () => {
    const user = userEvent.setup();
    render(<Sidebar items={items} />);

    const schoolButton = screen.getByRole('button', { name: /تسجيل بيانات/ });
    expect(schoolButton).toBeInTheDocument();
    expect(schoolButton).toHaveAttribute('aria-expanded', 'false');

    // Target element exists in DOM, hidden initially
    const listId = schoolButton.getAttribute('aria-controls')!;
    const controlledList = document.getElementById(listId);
    expect(controlledList).toBeInTheDocument();
    expect(controlledList).toHaveAttribute('hidden');

    // Click to expand
    await user.click(schoolButton);
    expect(schoolButton).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(listId)).not.toHaveAttribute('hidden');

    // Click to collapse again
    await user.click(schoolButton);
    expect(schoolButton).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById(listId)).toHaveAttribute('hidden');
  });

  it('auto-expands a collapsed group when pathname matches an active child inside it', async () => {
    const { rerender } = render(<Sidebar items={items} />);

    const schoolButton = screen.getByRole('button', { name: /تسجيل بيانات/ });
    expect(schoolButton).toHaveAttribute('aria-expanded', 'false');

    // Simulate navigation to /data/students/123
    pathname.mockReturnValue('/data/students/123');
    rerender(<Sidebar items={items} />);

    // Must auto-expand to true
    expect(schoolButton).toHaveAttribute('aria-expanded', 'true');
    const link = screen.getByRole('link', { name: /التلاميذ/ });
    expect(link).toHaveAttribute('aria-current', 'page');

    // Active group can still be collapsed manually
    const user = userEvent.setup();
    await user.click(schoolButton);
    expect(schoolButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('marks unavailable items as arriving soon and gives links a focus ring', () => {
    pathname.mockReturnValue('/data/students');
    render(<Sidebar items={items} />);
    const soon = screen.getByRole('link', { name: /الوثائق/ });
    expect(soon).toHaveAttribute('href', '/soon');
    expect(soon.textContent).toContain('قريبًا');
    expect(soon.className).toMatch(/focus-visible:ring-2/);
  });

  it('does not mark /admin home active on admin sub-pages', () => {
    pathname.mockReturnValue('/admin/members');
    const adminItems = [
      { key: 'home', labelAr: 'الرئيسية', href: '/admin', available: true, group: 'main' as const },
      { key: 'members', labelAr: 'الأعضاء', href: '/admin/members', available: true, group: 'admin' as const },
    ];
    render(<Sidebar items={adminItems} />);
    expect(screen.getByRole('link', { name: /الرئيسية/ })).not.toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /الأعضاء/ })).toHaveAttribute('aria-current', 'page');
  });
});
