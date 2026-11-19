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

  it('renders top-level main items directly without accordion header', () => {
    render(<Sidebar items={items} />);
    expect(screen.getByRole('navigation', { name: 'القائمة الرئيسية' })).toBeInTheDocument();
    const homeLink = screen.getByRole('link', { name: /الرئيسية/ });
    expect(homeLink).toBeInTheDocument();
    // main does not render as a collapsible accordion toggle
    expect(screen.queryByRole('button', { name: /الرئيسية/ })).not.toBeInTheDocument();
  });

  it('renders group headers as collapsible buttons with aria-expanded and toggles on click', async () => {
    const user = userEvent.setup();
    render(<Sidebar items={items} />);

    // Group toggle buttons
    const schoolButton = screen.getByRole('button', { name: /تسجيل بيانات/ });
    expect(schoolButton).toBeInTheDocument();
    expect(schoolButton).toHaveAttribute('aria-expanded');

    // Clicking toggles aria-expanded
    const initialExpanded = schoolButton.getAttribute('aria-expanded') === 'true';
    await user.click(schoolButton);
    expect(schoolButton).toHaveAttribute('aria-expanded', String(!initialExpanded));
  });

  it('auto-expands the group containing the active child route', () => {
    pathname.mockReturnValue('/students/123');
    render(<Sidebar items={items} />);

    const schoolButton = screen.getByRole('button', { name: /تسجيل بيانات/ });
    expect(schoolButton).toHaveAttribute('aria-expanded', 'true');

    const link = screen.getByRole('link', { name: /التلاميذ/ });
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('marks unavailable items as arriving soon and gives links a focus ring', () => {
    pathname.mockReturnValue('/students');
    render(<Sidebar items={items} />);
    const soon = screen.getByRole('link', { name: /الوثائق/ });
    expect(soon).toHaveAttribute('href', '/soon');
    expect(soon.textContent).toContain('قريبًا');
    expect(soon.className).toMatch(/focus-visible:ring-2/);
  });
});
