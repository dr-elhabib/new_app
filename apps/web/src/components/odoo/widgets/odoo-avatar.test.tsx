import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OdooAvatar } from './OdooAvatar';

describe('OdooAvatar', () => {
  it('renders initials when no image src is provided', () => {
    render(<OdooAvatar name="أحمد بن سالم" />);
    expect(screen.getByText('أ.س')).toBeInTheDocument();
  });

  it('renders image when valid src is provided', () => {
    render(<OdooAvatar name="سارة كريم" src="https://example.dz/photo.jpg" />);
    const img = screen.getByRole('img', { name: 'سارة كريم' });
    expect(img).toHaveAttribute('src', 'https://example.dz/photo.jpg');
  });

  it('renders presence dot with correct status', () => {
    const { container } = render(<OdooAvatar name="علي" status="online" />);
    expect(container.querySelector('[data-status="online"]')).toBeInTheDocument();
  });
});
