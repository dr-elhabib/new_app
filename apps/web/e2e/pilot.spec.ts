import { expect, test, type Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { ADMIN_PASSWORD, loginAsAdmin } from './helpers';

/**
 * The pilot journey (2.27) through the real UI: sign-up, student import, a grade
 * import with an unmatched student confirmed in the panel, and an interview
 * written offline. It runs against the seeded demo school ("ثانوية الأمير عبد
 * القادر", Oran) and creates one new adviser with a unique e-mail per run.
 * The API-level journey is apps/api/test/pilot-flow.e2e.test.ts.
 */
test.describe.configure({ mode: 'serial' });

const RUN = Date.now();
const EMAIL = `pilot+${RUN}@pilot.local`;
const PASSWORD = 'Passw0rd-valid';
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'latin1');
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

async function workbook(rows: string[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  for (const r of rows) ws.addRow(r);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('البريد الإلكتروني').fill(email);
  await page.getByLabel('كلمة السر').fill(password);
  await page.getByRole('button', { name: 'دخول' }).click();
}

/** An <input> under the <label> with this exact text (the sign-up labels are not linked by `for`). */
const field = (page: Page, label: string) => page.locator(`div:has(> label:text-is("${label}")) > input`);

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, 'the pilot journey runs on desktop');
});

test('1. an adviser signs up and attaches the attestation', async ({ page }) => {
  await page.goto('/signup');
  await field(page, 'الاسم واللقب').fill('أمينة بن علي');
  await field(page, 'رقم الهاتف').fill('0551234567');
  await field(page, 'البريد الإلكتروني').fill(EMAIL);
  await field(page, 'كلمة السر').fill(PASSWORD);
  await page.locator('div:has(> label:text-is("الولاية")) > select').selectOption('Oran');
  await page.locator('div:has(> label:text-is("البلدية")) > select').selectOption('Oran');
  await page
    .locator('div:has(> label:text-is("المؤسسة التعليمية")) > select')
    .selectOption({ label: 'ثانوية الأمير عبد القادر' });
  await page.getByRole('button', { name: 'تسجيل حساب' }).click();

  await expect(page).toHaveURL(/\/pending$/);
  await page.locator('input[type="file"]').setInputFiles({ name: 'attestation.pdf', mimeType: 'application/pdf', buffer: PDF });
  await expect(page.getByText('تم إرفاق شهادة العمل بنجاح')).toBeVisible();
});

test('2. the admin activates the account and the adviser signs in', async ({ page, browser }) => {
  test.skip(!ADMIN_PASSWORD, 'set SEED_ADMIN_PASSWORD');
  const adminPage = await (await browser.newContext()).newPage();
  await loginAsAdmin(adminPage);
  await adminPage.goto('/admin/members');
  const row = adminPage.locator('tr', { hasText: EMAIL });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'تفعيل', exact: true }).click();
  await expect(adminPage.locator('tr', { hasText: EMAIL }).getByRole('button', { name: 'تفعيل', exact: true })).toBeHidden();
  await adminPage.context().close();

  await signIn(page, EMAIL, PASSWORD);
  await expect(page).toHaveURL(/\/$/);
});

test('3. a student file is imported and its class is created', async ({ page }) => {
  await signIn(page, EMAIL, PASSWORD);
  await page.goto('/students');
  await page.getByRole('button', { name: 'استيراد التلاميذ' }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'students.xlsx',
    mimeType: XLSX_MIME,
    buffer: await workbook([
      ['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الجنس', 'القسم', 'الإعادة'],
      ['1001', 'أحمد بن علي', '2008-02-01', 'ذكر', '1AS1', 'لا'],
      ['1002', 'سارة بن عمر', '2008-03-02', 'أنثى', '1AS1', 'لا'],
      ['1003', 'ياسين مرابط', '2008-04-03', 'ذكر', '1AS1', 'لا'],
    ]),
  });
  await page.getByRole('button', { name: 'فحص الملف' }).click();
  await page.getByRole('button', { name: 'تأكيد واستيراد' }).click();
  await expect(page.getByText('تم استيراد 3 تلميذ بنجاح')).toBeVisible();
  await expect(page.getByText('أحمد بن علي')).toBeVisible();
});

test('4. a grade file with an unmatched student is confirmed in the panel', async ({ page }) => {
  await signIn(page, EMAIL, PASSWORD);
  await page.goto('/grades/import');
  await page.locator('div:has(> label:text-is("الفصل الدراسي")) > select').selectOption('T1');
  await page.locator('div:has(> label:text-is("القسم التربوي")) > select').selectOption('1AS1');
  await page.locator('input[type="file"]').setInputFiles({
    name: 't1.xlsx',
    mimeType: XLSX_MIME,
    buffer: await workbook([
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
      ['أحمد بن علي', '2008-02-01', '14'],
      ['سارة بن عمرو', '2008-03-02', '15'],
      ['ياسين مرابط', '2008-04-03', '13'],
    ]),
  });
  await page.getByRole('button', { name: 'فحص كشف النقاط' }).click();

  // The misspelt row is not applied silently: pick the right candidate.
  await expect(page.getByText('يتطلب معالجة المطابقات')).toBeVisible();
  await page.getByRole('button', { name: /سارة بن عمر \(2008-03-02\)/ }).click();
  await expect(page.getByText('جاهز للتأكيد')).toBeVisible();
  await page.getByRole('button', { name: 'تأكيد وحفظ النقاط في قاعدة البيانات' }).click();
  await expect(page.getByText('تم استيراد النقاط بنجاح')).toBeVisible();
});

test('5. an interview written offline is sent once when the connection returns', async ({ page, context }) => {
  await signIn(page, EMAIL, PASSWORD);
  await page.goto('/students');

  const api = page.context().request;
  const csrf = { 'x-oriachad': '1' };
  const list = await api.get('/api/students?limit=50');
  const studentId = ((await list.json()) as { items: Array<{ id: number; fullName: string }> }).items.find(
    (s) => s.fullName === 'أحمد بن علي',
  )!.id;
  const created = await api.post('/api/interviews', { headers: csrf, data: { studentId } });
  expect(created.status()).toBe(201);
  const interviewId = ((await created.json()) as { id: number }).id;

  await page.goto(`/casework/interviews/${interviewId}`);
  await page.getByRole('button', { name: 'تسجيل الإنجاز' }).click();
  await page.locator('textarea').first().fill('كُتبت دون اتصال');

  await context.setOffline(true);
  await page.locator('form').getByRole('button', { name: 'تسجيل الإنجاز' }).click();
  await expect(page.getByText('تم حفظ المسودة دون اتصال')).toBeVisible();
  await expect(page.getByText('غير مُرسَل (1)')).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText(/غير مُرسَل/)).toBeHidden({ timeout: 15_000 });

  const after = await api.get('/api/interviews');
  const done = ((await after.json()) as Array<{ status: string }>).filter((i) => i.status === 'DONE');
  expect(done).toHaveLength(1);
});
