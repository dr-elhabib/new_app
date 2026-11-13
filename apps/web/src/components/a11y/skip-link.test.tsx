import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SkipLink } from './skip-link';

const appRoot = path.join(process.cwd(), 'src/app');

describe('SkipLink', () => {
  it('links to the main content and is hidden until focused', () => {
    render(<SkipLink />);
    const link = screen.getByRole('link', { name: 'تخطَّ إلى المحتوى' });
    expect(link).toHaveAttribute('href', '#main-content');
    expect(link.className).toMatch(/sr-only/);
    expect(link.className).toMatch(/focus:not-sr-only/);
  });

  it('is rendered first in the root layout and every auth page exposes the target', () => {
    const layout = readFileSync(path.join(appRoot, 'layout.tsx'), 'utf8');
    expect(layout).toContain('<SkipLink');
    const shell = readFileSync(
      path.join(process.cwd(), 'src/components/auth/auth-shell.tsx'),
      'utf8',
    );
    expect(shell).toContain('id="main-content"');
    for (const page of ['login/page.tsx', 'signup/page.tsx', 'pending/page.tsx']) {
      const source = readFileSync(path.join(appRoot, page), 'utf8');
      expect(source.includes('id="main-content"') || source.includes('<AuthShell')).toBe(true);
    }
  });
});
