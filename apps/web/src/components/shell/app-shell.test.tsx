import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

const replaceMock = vi.fn();
const sessionState: { session: unknown } = { session: null };
vi.mock('@/lib/session', () => ({
  useSession: () => ({ session: sessionState.session, reload: vi.fn() }),
  getSelectedYearId: () => null,
  logout: vi.fn(),
  setSelectedYearId: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue([]),
  ApiClientError: class extends Error {},
}));

const { AppShell } = await import('./AppShell');

const activeSession = {
  user: {
    id: 1,
    fullName: 'أمين المستشار',
    role: 'ADVISER',
    schoolType: 'MIDDLE',
    status: 'ACTIVE',
  },
  currentYearId: 1,
  subscription: null,
};

describe('AppShell', () => {
  it('announces loading with aria-live and shows a skeleton, not "..."', () => {
    sessionState.session = null;
    const { container } = render(<AppShell>محتوى</AppShell>);
    const region = container.querySelector('[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(container.textContent).not.toContain('...');
  });

  it('renders a labelled hamburger with an SVG icon (no ☰ character)', () => {
    sessionState.session = activeSession;
    const { container } = render(<AppShell>محتوى</AppShell>);
    const burger = screen.getByRole('button', { name: 'فتح القائمة' });
    expect(burger.textContent).not.toContain('☰');
    expect(burger.querySelector('svg')).not.toBeNull();
    expect(container.textContent).not.toContain('☰');
  });

  it('keeps data-shell for print and exposes the skip target', () => {
    sessionState.session = activeSession;
    const { container } = render(<AppShell>محتوى</AppShell>);
    expect(container.querySelectorAll('[data-shell]').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('main#main-content')).not.toBeNull();
  });

  it('opens the drawer in a modal dialog, traps focus, and returns it on Escape', async () => {
    sessionState.session = activeSession;
    const user = userEvent.setup();
    render(<AppShell>محتوى</AppShell>);
    const burger = screen.getByRole('button', { name: 'فتح القائمة' });
    await user.click(burger);
    const drawer = await screen.findByRole('dialog');
    await waitFor(() => expect(drawer.contains(document.activeElement)).toBe(true));
    expect(drawer.className).toMatch(/overscroll-contain/);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toBe(burger));
  });

  it('brand name is not translated by machine translation', () => {
    sessionState.session = activeSession;
    render(<AppShell>محتوى</AppShell>);
    expect(screen.getByText('أوريٌاشاد')).toHaveAttribute('translate', 'no');
  });

  it('renders quick actions toolbar in the header for active sessions', () => {
    sessionState.session = activeSession;
    render(<AppShell>محتوى</AppShell>);
    expect(screen.getByRole('toolbar', { name: 'شريط الوصول السريع' })).toBeInTheDocument();
  });

  it('keeps header and sidebar fixed while scrolling only the main content area', () => {
    sessionState.session = activeSession;
    const { container } = render(<AppShell>محتوى</AppShell>);
    const root = container.firstElementChild;
    expect(root?.className).toMatch(/\bh-screen\b/);
    expect(root?.className).toMatch(/\boverflow-hidden\b/);

    const main = container.querySelector('main#main-content');
    expect(main?.parentElement?.className).toMatch(/\boverflow-y-auto\b/);

    const aside = container.querySelector('aside[data-shell]');
    expect(aside?.className).toMatch(/\bh-full\b/);
  });

  it('redirects ADMIN users to /admin and does not render adviser children', async () => {
    replaceMock.mockReset();
    sessionState.session = {
      ...activeSession,
      user: { ...activeSession.user, role: 'ADMIN', schoolType: null },
    };
    render(<AppShell>محتوى المستشار</AppShell>);
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/admin'));
    expect(screen.queryByText('محتوى المستشار')).not.toBeInTheDocument();
  });
});
