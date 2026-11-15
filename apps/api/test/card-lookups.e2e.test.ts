import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { createEstablishment, createUser, loginAgent } from './support/users';
import { seedCardLookups } from '../src/db/seeds/card-lookups';

describe('Admin Card Lookups', () => {
  let t: TestApp;
  let establishmentId: number;
  let adminAgent: any;
  let adviserAgent: any;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);

    const { user: admin, password: adminPass } = await createUser(t.db, {
      role: 'ADMIN',
      status: 'ACTIVE',
      establishmentId,
    });
    adminAgent = await loginAgent(t, admin.email, adminPass);

    const { user: adviser, password: adviserPass } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    adviserAgent = await loginAgent(t, adviser.email, adviserPass);
  });

  it('admin creates, lists, updates, and archives a tc-category', async () => {
    const res = await adminAgent
      .post('/api/admin/tc-categories')
      .send({ nameAr: 'توجيه', code: 'ORIENT', nameEn: 'Orientation' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.nameAr).toBe('توجيه');

    const list = await adminAgent.get('/api/admin/tc-categories');
    expect(list.body).toHaveLength(1);

    const upd = await adminAgent
      .put(`/api/admin/tc-categories/${res.body.id}`)
      .send({ nameAr: 'توجيه محدث' });
    expect(upd.body.nameAr).toBe('توجيه محدث');

    await adminAgent.post(`/api/admin/tc-categories/${res.body.id}/archive`).expect(204);
    const after = await adminAgent.get('/api/admin/tc-categories');
    expect(after.body).toHaveLength(0);
  });

  it('admin CRUD for audiences', async () => {
    const res = await adminAgent.post('/api/admin/audiences').send({ nameAr: 'التلاميذ' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();

    const list = await adminAgent.get('/api/admin/audiences');
    expect(list.body).toHaveLength(1);

    const upd = await adminAgent
      .put(`/api/admin/audiences/${res.body.id}`)
      .send({ nameAr: 'أولياء الأمور' });
    expect(upd.body.nameAr).toBe('أولياء الأمور');

    await adminAgent.post(`/api/admin/audiences/${res.body.id}/archive`).expect(204);
    const after = await adminAgent.get('/api/admin/audiences');
    expect(after.body).toHaveLength(0);
  });

  it('admin CRUD for general-objectives', async () => {
    const res = await adminAgent
      .post('/api/admin/general-objectives')
      .send({ contentAr: 'هدف عام تجريبي' });
    expect(res.status).toBe(201);

    const list = await adminAgent.get('/api/admin/general-objectives');
    expect(list.body).toHaveLength(1);

    const upd = await adminAgent
      .put(`/api/admin/general-objectives/${res.body.id}`)
      .send({ contentAr: 'هدف محدث' });
    expect(upd.body.contentAr).toBe('هدف محدث');

    await adminAgent.post(`/api/admin/general-objectives/${res.body.id}/archive`).expect(204);
    const after = await adminAgent.get('/api/admin/general-objectives');
    expect(after.body).toHaveLength(0);
  });

  it('admin CRUD for human-tools', async () => {
    const res = await adminAgent
      .post('/api/admin/human-tools')
      .send({ firstName: 'أحمد', lastName: 'بن صالح', address: 'الجزائر' });
    expect(res.status).toBe(201);

    const list = await adminAgent.get('/api/admin/human-tools');
    expect(list.body).toHaveLength(1);

    const upd = await adminAgent
      .put(`/api/admin/human-tools/${res.body.id}`)
      .send({ firstName: 'محمد' });
    expect(upd.body.firstName).toBe('محمد');

    await adminAgent.post(`/api/admin/human-tools/${res.body.id}/archive`).expect(204);
    const after = await adminAgent.get('/api/admin/human-tools');
    expect(after.body).toHaveLength(0);
  });

  it('admin CRUD for official-text-categories and official-texts', async () => {
    const cat = await adminAgent
      .post('/api/admin/official-text-categories')
      .send({ nameAr: 'مناشير وزارية' });
    expect(cat.status).toBe(201);

    const catList = await adminAgent.get('/api/admin/official-text-categories');
    expect(catList.body).toHaveLength(1);

    const textRes = await adminAgent.post('/api/admin/official-texts').send({
      number: '123/2024',
      titleAr: 'منشور وزاري خاص بالتوجيه',
      date: '2024-01-15',
      categoryId: cat.body.id,
    });
    expect(textRes.status).toBe(201);

    const textList = await adminAgent.get('/api/admin/official-texts');
    expect(textList.body).toHaveLength(1);

    const upd = await adminAgent
      .put(`/api/admin/official-texts/${textRes.body.id}`)
      .send({ titleAr: 'منشور معدل' });
    expect(upd.body.titleAr).toBe('منشور معدل');

    await adminAgent.post(`/api/admin/official-texts/${textRes.body.id}/archive`).expect(204);
    const afterText = await adminAgent.get('/api/admin/official-texts');
    expect(afterText.body).toHaveLength(0);

    await adminAgent
      .post(`/api/admin/official-text-categories/${cat.body.id}/archive`)
      .expect(204);
    const afterCat = await adminAgent.get('/api/admin/official-text-categories');
    expect(afterCat.body).toHaveLength(0);
  });

  it('adviser cannot access admin lookup endpoints', async () => {
    const res = await adviserAgent.get('/api/admin/tc-categories');
    expect(res.status).toBe(403);
  });

  it('seedCardLookups seeds default categories, audiences, and official text categories idempotently', async () => {
    await seedCardLookups(t.db);
    const cats = await adminAgent.get('/api/admin/tc-categories');
    expect(cats.body).toHaveLength(5);
    const auds = await adminAgent.get('/api/admin/audiences');
    expect(auds.body).toHaveLength(5);
    const offCats = await adminAgent.get('/api/admin/official-text-categories');
    expect(offCats.body).toHaveLength(3);

    // Idempotent: running again does not duplicate or throw
    await seedCardLookups(t.db);
    const cats2 = await adminAgent.get('/api/admin/tc-categories');
    expect(cats2.body).toHaveLength(5);
  });
});
