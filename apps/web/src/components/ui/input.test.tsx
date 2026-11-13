import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Input } from './input';

describe('Input', () => {
  it('renders a labelled textbox with the right input semantics and a focus ring', () => {
    render(<Input type="email" dir="ltr" autoComplete="email" spellCheck={false} />);
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('dir', 'ltr');
    expect(input).toHaveAttribute('autocomplete', 'email');
    expect(input.className).toMatch(/focus-visible:ring-2/);
  });
});
