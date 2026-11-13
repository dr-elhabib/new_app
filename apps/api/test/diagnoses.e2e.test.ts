import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { notifications } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('Diagnosis Catalogue & Private Supports (2.21)', () => {
  let t: TestApp;
  let establishmentId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    await createCurrentYear(t);
  });

  it('adviser sees official diagnoses with own supports merged', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const adminAgent = await loginAgent(t, admin.email, adminPass);

    // 1. Admin creates official diagnosis
    const diagRes = await adminAgent.post('/api/admin/diagnoses').send({
      categoryAr: 'صعوبات التعلم',
      titleAr: 'عسر القراءة (الدسلكسيا)',
      descriptionAr: 'صعوبة خاصة في القراءة والتهجئة',
      supports: [
        {
          key: 'official-1',
          titleAr: 'تكييف نصوص القراءة',
          bodyAr: 'استخدام خط كبير ومسافات واضحة',
        },
      ],
      legalProcedures: ['إشعار ولي الأمر', 'تقرير المتابعة'],
      directions: ['توجيه نحو الأرطفوني'],
    });
    expect(diagRes.status).toBe(201);
    const diagId = diagRes.body.id;

    // 2. Adviser logs in and adds a private support
    const { user: adv, password: advPass } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const advAgent = await loginAgent(t, adv.email, advPass);

    const supRes = await advAgent.post('/api/supports').send({
      diagnosisId: diagId,
      titleAr: 'بطاقات الكلمات المصورة الخاصة بي',
      bodyAr: 'استعمال تقنية البطاقات الملونة',
    });
    expect(supRes.status).toBe(201);

    // 3. Adviser gets catalogue -> sees official + MINE merged
    const catRes = await advAgent.get(`/api/diagnoses/${diagId}`);
    expect(catRes.status).toBe(200);
    expect(catRes.body.titleAr).toBe('عسر القراءة (الدسلكسيا)');
    expect(catRes.body.supports).toHaveLength(2);

    const officialSup = catRes.body.supports.find((s: { origin: string }) => s.origin === 'OFFICIAL');
    const mineSup = catRes.body.supports.find((s: { origin: string }) => s.origin === 'MINE');

    expect(officialSup).toBeDefined();
    expect(officialSup.titleAr).toBe('تكييف نصوص القراءة');

    expect(mineSup).toBeDefined();
    expect(mineSup.titleAr).toBe('بطاقات الكلمات المصورة الخاصة بي');
  });

  it('private support invisible to another adviser (isolation on PATCH /api/supports/:id)', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const adminAgent = await loginAgent(t, admin.email, adminPass);

    const diagRes = await adminAgent.post('/api/admin/diagnoses').send({
      categoryAr: 'سلوكي',
      titleAr: 'فرط الحركة',
      supports: [],
    });
    const diagId = diagRes.body.id;

    // Adviser 1 creates support
    const { user: adv1, password: p1 } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent1 = await loginAgent(t, adv1.email, p1);

    const supRes = await agent1.post('/api/supports').send({
      diagnosisId: diagId,
      titleAr: 'دعم خاص بمستشار 1',
      bodyAr: 'تفاصيل خاصة',
    });
    const supId = supRes.body.id;

    // Adviser 2 cannot edit or see Adviser 1's support
    const { user: adv2, password: p2 } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent2 = await loginAgent(t, adv2.email, p2);

    const patchRes = await agent2.patch(`/api/supports/${supId}`).send({
      titleAr: 'محاولة تعديل غير مصرح بها',
    });
    expect(patchRes.status).toBe(404);

    // Adviser 2 fetching diagnosis sees only official supports (0 supports)
    const viewRes = await agent2.get(`/api/diagnoses/${diagId}`);
    expect(viewRes.status).toBe(200);
    expect(viewRes.body.supports).toHaveLength(0);
  });

  it('suggest → admin sees it → accept copies it and notifies', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const adminAgent = await loginAgent(t, admin.email, adminPass);

    const diagRes = await adminAgent.post('/api/admin/diagnoses').send({
      categoryAr: 'نفسي',
      titleAr: 'القلق المدرسي',
      supports: [],
    });
    const diagId = diagRes.body.id;

    // Adviser creates support and suggests it
    const { user: adv, password: advPass } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const advAgent = await loginAgent(t, adv.email, advPass);

    const supRes = await advAgent.post('/api/supports').send({
      diagnosisId: diagId,
      titleAr: 'تقنية التنفس البطني',
      bodyAr: 'تمرين تنفس قبل الامتحانات',
    });
    const supId = supRes.body.id;

    const suggRes = await advAgent.post(`/api/supports/${supId}/suggest`);
    expect(suggRes.status).toBe(200);

    // Admin lists suggestions
    const listRes = await adminAgent.get('/api/admin/supports/suggestions');
    expect(listRes.status).toBe(200);
    expect(listRes.body.some((s: { id: number }) => s.id === supId)).toBe(true);

    // Admin accepts suggestion
    const acceptRes = await adminAgent.post(`/api/admin/supports/${supId}/accept`);
    expect(acceptRes.status).toBe(200);

    // Official diagnosis now includes this support in its supports array
    const updatedDiag = await adminAgent.get(`/api/admin/diagnoses/${diagId}`);
    expect(updatedDiag.status).toBe(200);
    expect(updatedDiag.body.supports).toHaveLength(1);
    expect(updatedDiag.body.supports[0].titleAr).toBe('تقنية التنفس البطني');

    // Adviser receives notification
    const [notif] = await t.db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, adv.id));
    expect(notif).toBeDefined();
    expect(notif!.kind).toBe('SUPPORT_ACCEPTED');
  });

  it('admin edit bumps version', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const adminAgent = await loginAgent(t, admin.email, adminPass);

    const createRes = await adminAgent.post('/api/admin/diagnoses').send({
      categoryAr: 'صحي',
      titleAr: 'الربو والأنشطة الرياضية',
      supports: [],
    });
    const diagId = createRes.body.id;
    expect(createRes.body.version).toBe(1);

    const editRes = await adminAgent.put(`/api/admin/diagnoses/${diagId}`).send({
      descriptionAr: 'تحديث الشرح',
    });
    expect(editRes.status).toBe(200);
    expect(editRes.body.version).toBe(2);
  });

  it('adviser cannot reach admin catalogue routes', async () => {
    const { user: adv, password: advPass } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const advAgent = await loginAgent(t, adv.email, advPass);

    const res = await advAgent.get('/api/admin/diagnoses');
    expect(res.status).toBe(403);
  });
});
