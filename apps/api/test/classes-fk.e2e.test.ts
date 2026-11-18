import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ClassesService } from '../src/students/classes.service';
import { classes, levels, streams } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('classes level/specialty foreign keys', () => {
  let t: TestApp;
  let establishmentId: number;
  let currentId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    currentId = (await createCurrentYear(t)).currentId;
  });

  async function ensure(adviserId: number, codes: string[]) {
    const svc = t.app.get(ClassesService);
    return svc.ensureClasses(t.db, { adviserId, yearId: currentId, readOnly: false } as never, codes);
  }

  it('resolves secondary class level and stream codes to ids', async () => {
    const { user } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId });
    const map = await ensure(user.id, ['2AS-SE1']);
    const [row] = await t.db.select().from(classes).where(eq(classes.id, map.get('2AS-SE1')!));
    const [lvl] = await t.db.select().from(levels).where(eq(levels.id, row!.levelId));
    const [spec] = await t.db.select().from(streams).where(eq(streams.id, row!.specialtyId!));
    expect(lvl?.code).toBe('2AS');
    expect(spec?.code).toBe('SE');
  });

  it('leaves specialtyId null for a middle-school class', async () => {
    const { user } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId });
    const map = await ensure(user.id, ['4AM1']);
    const [row] = await t.db.select().from(classes).where(eq(classes.id, map.get('4AM1')!));
    const [lvl] = await t.db.select().from(levels).where(eq(levels.id, row!.levelId));
    expect(lvl?.code).toBe('4AM');
    expect(row!.specialtyId).toBeNull();
  });

  it('exposes resolved level and specialty names on the class API', async () => {
    const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId });
    const map = await ensure(user.id, ['2AS-SE1']);
    const agent = await loginAgent(t, user.email, password);
    const res = await agent.get(`/api/classes/${map.get('2AS-SE1')}`);
    expect(res.status).toBe(200);
    expect(res.body.levelNameAr).toBe('ثانية ثانوي');
    expect(res.body.specialtyNameAr).toBe('علوم تجريبية');
    expect(typeof res.body.levelId).toBe('number');
  });
});
