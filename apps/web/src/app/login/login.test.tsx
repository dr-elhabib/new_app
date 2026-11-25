import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams('expired=1'),
}));
vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn().mockRejectedValue(new Error('boom')),
  ApiClientError: class extends Error {},
}));

const { default: LoginPage } = await import('./page');

describe('LoginPage', () => {
  it('shows branding and the form side by side', () => {
    render(<LoginPage />);
    expect(screen.getByText('أوريٌاشاد')).toHaveAttribute('translate', 'no');
    expect(screen.getByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
  });

  it('does not spell-check the email field and uses correct autocomplete', () => {
    render(<LoginPage />);
    const email = screen.getByLabelText('البريد الإلكتروني');
    expect(email).toHaveAttribute('spellcheck', 'false');
    expect(email).toHaveAttribute('autocomplete', 'email');
    expect(email).toHaveAttribute('dir', 'ltr');
    expect(screen.getByLabelText('كلمة السر')).toHaveAttribute('autocomplete', 'current-password');
  });

  it('moves focus to the error message when sign-in fails', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);
    await user.type(screen.getByLabelText('البريد الإلكتروني'), 'a@b.dz');
    await user.type(screen.getByLabelText('كلمة السر'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'دخول' }));
    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(document.activeElement).toBe(alert));
  });

  it('toggles password visibility and renders mode navigation and old logo', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    const passwordInput = screen.getByLabelText('كلمة السر');
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByRole('button', { name: 'إظهار كلمة السر' });
    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'إخفاء كلمة السر' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(screen.getAllByRole('link', { name: 'إنشاء حساب جديد' })[0]).toHaveAttribute(
      'href',
      '/signup',
    );
    expect(screen.getByAltText('شعار أوريٌاشاد')).toHaveAttribute('src', '/images/logo.png');
  });
});
