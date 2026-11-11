import { expect, test } from '@playwright/test';
import { loginAsAdmin } from './helpers';

test('shared A4 RTL print layout hides app shell and renders multi-page PDF', async ({
  page,
  browserName,
}) => {
  await loginAsAdmin(page);
  await page.goto('/print-demo');

  // Verify elements in screen media
  await expect(page.getByText('وزارة التربية الوطنية')).toBeVisible();
  await expect(page.getByRole('button', { name: 'طباعة' })).toBeVisible();

  // Emulate print media
  await page.emulateMedia({ media: 'print' });

  // Ministry text remains visible
  await expect(page.getByText('وزارة التربية الوطنية')).toBeVisible();

  // Shell and print button are hidden in print media
  await expect(page.locator('[data-shell]').first()).toBeHidden();
  await expect(page.getByRole('button', { name: 'طباعة' })).toBeHidden();

  // On Chromium, generate A4 PDF and verify page count ≥ 2
  if (browserName === 'chromium') {
    const pdf = await page.pdf({ format: 'A4', printBackground: true });
    expect(pdf.length).toBeGreaterThan(0);

    const pdfString = pdf.toString('latin1');
    const pageMatches = pdfString.match(/\/Type\s*\/Page\b/g);
    const pageCount = pageMatches ? pageMatches.length : 0;

    expect(pageCount).toBeGreaterThanOrEqual(2);
  }
});
