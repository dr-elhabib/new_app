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

  it('diagnosis views include linked resources populated from join tables', async () => {
    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    const adminAgent = await loginAgent(t, admin.email, adminPass);

    const diagRes = await adminAgent.post('/api/admin/diagnoses').send({
      categoryAr: 'صعوبات التعلم',
      titleAr: 'عسر الحساب',
      supports: [],
    });
    const diagId = diagRes.body.id;

    // Create 4 resources
    const ssRes = await adminAgent.post('/api/admin/support-students').send({
      nameAr: 'بطاقة الرياضيات المساعدة',
      url: 'https://example.com/math.pdf',
    });
    expect(ssRes.status).toBe(201);
    const ssId = ssRes.body.id;

    const scRes = await adminAgent.post('/api/admin/support-counselors').send({
      nameAr: 'دليل تشخيص صعوبات الحساب',
    });
    expect(scRes.status).toBe(201);
    const scId = scRes.body.id;

    const rpRes = await adminAgent.post('/api/admin/required-procedures').send({
      nameAr: 'جلسة عمل مع أستاذ الرياضيات',
    });
    expect(rpRes.status).toBe(201);
    const rpId = rpRes.body.id;

    const dsRes = await adminAgent.post('/api/admin/direction-sheds').send({
      nameAr: 'تقييم نفسي عصبي حركي',
    });
    expect(dsRes.status).toBe(201);
    const dsId = dsRes.body.id;

    // Link resources to diagnosis
    await adminAgent.put(`/api/admin/diagnoses/${diagId}/support-students`).send({ ids: [ssId] });
    await adminAgent.put(`/api/admin/diagnoses/${diagId}/support-counselors`).send({ ids: [scId] });
    await adminAgent.put(`/api/admin/diagnoses/${diagId}/required-procedures`).send({ ids: [rpId] });
    await adminAgent.put(`/api/admin/diagnoses/${diagId}/direction-sheds`).send({ ids: [dsId] });

    // Adviser gets diagnosis detail
    const { user: adv, password: advPass } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const advAgent = await loginAgent(t, adv.email, advPass);

    const getRes = await advAgent.get(`/api/diagnoses/${diagId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.supportStudents).toHaveLength(1);
    expect(getRes.body.supportStudents[0].nameAr).toBe('بطاقة الرياضيات المساعدة');
    expect(getRes.body.supportCounselors).toHaveLength(1);
    expect(getRes.body.supportCounselors[0].nameAr).toBe('دليل تشخيص صعوبات الحساب');
    expect(getRes.body.requiredProcedures).toHaveLength(1);
    expect(getRes.body.requiredProcedures[0].nameAr).toBe('جلسة عمل مع أستاذ الرياضيات');
    expect(getRes.body.directionSheds).toHaveLength(1);
    expect(getRes.body.directionSheds[0].nameAr).toBe('تقييم نفسي عصبي حركي');

    // Adviser lists catalogue
    const listRes = await advAgent.get('/api/diagnoses');
    expect(listRes.status).toBe(200);
    const item = listRes.body.find((d: { id: number }) => d.id === diagId);
    expect(item).toBeDefined();
    expect(item.supportStudents).toHaveLength(1);
    expect(item.supportCounselors).toHaveLength(1);
    expect(item.requiredProcedures).toHaveLength(1);
    expect(item.directionSheds).toHaveLength(1);
  });
});
