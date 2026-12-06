import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pathname = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: () => pathname() }));

const items = [
  { key: 'home', labelAr: 'الرئيسية', href: '/', available: true, group: 'main' as const },
  { key: 'students', labelAr: 'التلاميذ', href: '/data/students', available: true, group: 'school' as const },
  { key: 'interviews', labelAr: 'المقابلات', href: '/casework/interviews', available: true, group: 'casework' as const },
];

describe('SlimSidebar', () => {
  beforeEach(() => pathname.mockReturnValue('/'));

  it('renders a compact 64px (w-16) navigation rail with centered icons and separators between groups', async () => {
    const { SlimSidebar } = await import('./SlimSidebar');
    render(<SlimSidebar items={items} />);
    const nav = screen.getByRole('navigation', { name: 'القائمة الجانبية السريعة' });
    expect(nav).toBeInTheDocument();
    expect(nav.className).toContain('w-16');
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(3);
    // Every link has an SVG icon
    links.forEach((link) => {
      expect(link.querySelector('svg')).not.toBeNull();
    });

    // Separators between groups in collapsed rail mode
    const separators = screen.getAllByRole('separator');
    expect(separators.length).toBeGreaterThanOrEqual(1);
  });

  it('marks current route active and supports collapse/expand toggle with grouped accordions', async () => {
    pathname.mockReturnValue('/data/students');
    const { SlimSidebar } = await import('./SlimSidebar');
    const user = userEvent.setup();
    render(<SlimSidebar items={items} />);
    const studentsLink = screen.getByRole('link', { name: /التلاميذ/ });
    expect(studentsLink).toHaveAttribute('aria-current', 'page');

    const toggle = screen.getByRole('button', { name: /تبديل عرض القائمة/ });
    expect(toggle).toBeInTheDocument();
    await user.click(toggle);
    const nav = screen.getByRole('navigation', { name: 'القائمة الجانبية السريعة' });
    expect(nav.className).toContain('w-56');

    // When expanded, group headers appear
    const schoolGroupButton = screen.getByRole('button', { name: /تسجيل بيانات/ });
    expect(schoolGroupButton).toBeInTheDocument();
    expect(schoolGroupButton).toHaveAttribute('aria-expanded', 'true');
  });

  it('auto-expands a collapsed group in expanded mode when navigating to a route inside it', async () => {
    const { SlimSidebar } = await import('./SlimSidebar');
    const user = userEvent.setup();
    const { rerender } = render(<SlimSidebar items={items} />);

    // Expand sidebar
    const toggle = screen.getByRole('button', { name: /تبديل عرض القائمة/ });
    await user.click(toggle);

    const schoolGroupButton = screen.getByRole('button', { name: /تسجيل بيانات/ });
    expect(schoolGroupButton).toHaveAttribute('aria-expanded', 'false');

    // Controlled list remains in DOM but is hidden initially
    const listId = schoolGroupButton.getAttribute('aria-controls')!;
    expect(document.getElementById(listId)).toHaveAttribute('hidden');

    // Navigate to active student route
    pathname.mockReturnValue('/data/students');
    rerender(<SlimSidebar items={items} />);

    // Must auto-expand
    expect(schoolGroupButton).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(listId)).not.toHaveAttribute('hidden');

    // Active group can still be collapsed manually
    await user.click(schoolGroupButton);
    expect(schoolGroupButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not mark /admin home active on admin sub-pages', async () => {
    const { SlimSidebar } = await import('./SlimSidebar');
    pathname.mockReturnValue('/admin/members');
    const adminItems = [
      { key: 'home', labelAr: 'الرئيسية', href: '/admin', available: true, group: 'main' as const },
      { key: 'members', labelAr: 'الأعضاء', href: '/admin/members', available: true, group: 'admin' as const },
    ];
    render(<SlimSidebar items={adminItems} />);
    expect(screen.getByRole('link', { name: /الرئيسية/ })).not.toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /الأعضاء/ })).toHaveAttribute('aria-current', 'page');
  });
});
