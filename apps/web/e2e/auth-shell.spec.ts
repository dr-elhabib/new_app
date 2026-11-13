import { expect, test } from '@playwright/test';
import { loginAsAdmin } from './helpers';

test('an anonymous visitor is sent to sign in', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
});

test('the seeded admin signs in, sees the admin menu, and signs out', async ({
  page,
  isMobile,
}) => {
  await loginAsAdmin(page);
  if (isMobile) await page.getByRole('button', { name: 'فتح القائمة' }).click();
  await expect(page.getByRole('link', { name: /الأعضاء/ })).toBeVisible();
  if (isMobile) await page.getByRole('button', { name: 'إغلاق' }).click();
  await page.getByRole('button', { name: 'قائمة الحساب' }).click();
  await page.getByRole('menuitem', { name: 'تسجيل الخروج' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('on a phone the menu stays hidden until opened', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only');
  await loginAsAdmin(page);
  await expect(page.getByRole('link', { name: /الأعضاء/ })).toBeHidden();
  await page.getByRole('button', { name: 'فتح القائمة' }).click();
  await expect(page.getByRole('link', { name: /الأعضاء/ })).toBeVisible();
});

test('an expired session lands on sign-in with "انتهت الجلسة"', async ({ page, context }) => {
  await loginAsAdmin(page);
  await context.clearCookies({ name: 'oa_at' });
  await context.addCookies([
    { name: 'oa_rt', value: 'no-longer-valid', domain: 'localhost', path: '/api/auth' },
  ]);
  await page.reload();
  await expect(page).toHaveURL(/\/login\?expired=1$/);
  await expect(page.getByRole('alert')).toContainText('انتهت الجلسة');
});
