import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  it('renders a real <button> with a visible focus ring and accessible name', () => {
    render(<Button>حفظ</Button>);
    const button = screen.getByRole('button', { name: 'حفظ' });
    expect(button).toBeInTheDocument();
    expect(button.className).toMatch(/focus-visible:ring-2/);
    expect(button.className).toMatch(/focus-visible:ring-ring/);
  });

  it('applies the destructive variant', () => {
    render(<Button variant="destructive">حذف</Button>);
    expect(screen.getByRole('button', { name: 'حذف' }).className).toMatch(/bg-destructive/);
  });

  it('is disabled and reports busy when asked', () => {
    render(
      <Button disabled aria-busy="true">
        جاري…
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'جاري…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('renders as a child element with asChild (navigation stays a real <a>)', () => {
    render(
      <Button asChild>
        <a href="/data/students">التلاميذ</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'التلاميذ' })).toHaveAttribute('href', '/data/students');
  });
});
