import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

const { PublicShell } = await import('./public-shell');
const { default: LandingPage } = await import('@/app/(public)/landing/page');
const { default: OutputsPage } = await import('@/app/(public)/outputs/page');
const { default: GuidePage } = await import('@/app/(public)/guide/page');

describe('Public website pages', () => {
  it('renders PublicShell with brand name, navigation links, and main-content skip target', () => {
    render(
      <PublicShell>
        <div>محتوى تجريبي</div>
      </PublicShell>,
    );

    const brandLabels = screen.getAllByText('أوريٌاشاد');
    expect(brandLabels.length).toBeGreaterThanOrEqual(1);
    expect(brandLabels[0]).toHaveAttribute('translate', 'no');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('link', { name: 'الدخول' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'إنشاء حساب' })).toHaveAttribute('href', '/signup');
  });

  it('renders LandingPage hero, AI section, and old logo', () => {
    render(<LandingPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('أوريٌاشاد');
    expect(screen.getByAltText('شعار أوريٌاشاد')).toHaveAttribute('src', '/images/logo.png');
    expect(screen.getByAltText('الذكاء الاصطناعي في التعليم')).toHaveAttribute(
      'src',
      '/images/homepage/AI-Education.jpg',
    );
  });

  it('toggles document accordion groups in OutputsPage', async () => {
    const user = userEvent.setup();
    render(<OutputsPage />);

    const dashboardBtn = screen.getByRole('button', { name: /الوثائق الخاصة بلوحة القيادة/ });
    expect(dashboardBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(dashboardBtn);
    expect(dashboardBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('أوقات فراغ التلاميذ')).toBeInTheDocument();
  });

  it('reveals support contact details in GuidePage when toggled', async () => {
    const user = userEvent.setup();
    render(<GuidePage />);

    const toggleBtn = screen.getByRole('button', { name: /عرض معلومات التواصل/ });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('+213 782 828 484')).toBeInTheDocument();
  });
});
