import { expect, type Page } from '@playwright/test';

export const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@oriachad.dz';
export const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? '';

/** Sign in through the form as the seeded admin. */
export async function loginAsAdmin(page: Page): Promise<void> {
  if (!ADMIN_PASSWORD) throw new Error('Set SEED_ADMIN_PASSWORD for the e2e tests');
  await page.goto('/login');
  await page.getByLabel('البريد الإلكتروني').fill(ADMIN_EMAIL);
  await page.getByLabel('كلمة السر').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page).toHaveURL(/\/$/);
}
