import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

function Probe() {
  return <button type="button">مرحبا</button>;
}

describe('UI test harness', () => {
  it('renders a React component into jsdom with jest-dom matchers', () => {
    render(<Probe />);
    expect(screen.getByRole('button', { name: 'مرحبا' })).toBeInTheDocument();
  });
});
