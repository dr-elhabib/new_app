import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './badge';
import { Card } from './card';
import { Input } from './input';
import { Label } from './label';
import { Skeleton } from './skeleton';

describe('primitives', () => {
  it('Card is a rounded card surface', () => {
    render(<Card data-testid="card" />);
    const card = screen.getByTestId('card');
    expect(card.className).toMatch(/rounded-xl/);
    expect(card.className).toMatch(/bg-card/);
  });

  it('Badge renders the destructive variant', () => {
    render(<Badge variant="destructive">متأخر</Badge>);
    expect(screen.getByText('متأخر').className).toMatch(/bg-destructive/);
  });

  it('Skeleton is decorative and stills itself for reduced motion', () => {
    render(<Skeleton data-testid="skeleton" />);
    const skeleton = screen.getByTestId('skeleton');
    expect(skeleton).toHaveAttribute('aria-hidden', 'true');
    expect(skeleton.className).toMatch(/motion-reduce:animate-none/);
  });

  it('Label associates with its input', () => {
    render(
      <div>
        <Label htmlFor="search">بحث</Label>
        <Input id="search" />
      </div>,
    );
    expect(screen.getByLabelText('بحث')).toBe(screen.getByRole('textbox'));
  });
});
