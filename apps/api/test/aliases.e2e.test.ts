import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AliasesService } from '../src/aliases/aliases.service';
import { createTestApp, type TestApp } from './support/app';
import { expectOwnerIsolation } from './support/isolation';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('label aliases (normalization, resolution, and promotion)', () => {
  let t: TestApp;
  let service: AliasesService;

  beforeAll(async () => {
    t = await createTestApp();
    service = t.app.get(AliasesService);
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
  });

  it('an adviser alias wins over a global one', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);

    // Global alias: 'ريض' -> 'Mathematics Global'
    await service.create(null, {
      kind: 'SUBJECT',
      raw: 'ريض',
      canonical: 'Mathematics Global',
    });

    // Adviser's own alias: 'ريض' -> 'Mathematics Personal'
    await service.create(user.id, {
      kind: 'SUBJECT',
      raw: 'ريض',
      canonical: 'Mathematics Personal',
    });

    // Resolve for this adviser -> personal wins
    const resolved = await service.resolve(user.id, 'SUBJECT', 'ريض');
    expect(resolved).toBe('Mathematics Personal');
  });

  it("another adviser's alias is not used", async () => {
    await createCurrentYear(t);
    const estId = await createEstablishment(t.db);
    const a = await createUser(t.db, { establishmentId: estId });
    const b = await createUser(t.db, { establishmentId: estId });

    // Adviser A registers alias
    await service.create(a.user.id, {
      kind: 'STREAM',
      raw: 'ع ت',
      canonical: 'علوم تجريبية',
    });

    // Adviser B resolves 'ع ت' -> null (not found)
    const resolvedB = await service.resolve(b.user.id, 'STREAM', 'ع ت');
    expect(resolvedB).toBeNull();
  });

  it("promote creates a global alias that another adviser's resolve finds", async () => {
    await createCurrentYear(t);
    const estId = await createEstablishment(t.db);
    const a = await createUser(t.db, { establishmentId: estId });
    const b = await createUser(t.db, { establishmentId: estId });
    const admin = await createUser(t.db, { role: 'ADMIN', schoolType: null });

    const adminAgent = await loginAgent(t, admin.user.email, admin.password);

    // Adviser A creates alias
    const aliasA = await service.create(a.user.id, {
      kind: 'HEADER',
      raw: 'المعدل العام',
      canonical: 'GENERAL_AVERAGE',
    });

    // Before promote, adviser B doesn't see it
    expect(await service.resolve(b.user.id, 'HEADER', 'المعدل العام')).toBeNull();

    // Admin promotes it
    const promoteRes = await adminAgent
      .post(`/api/admin/aliases/${aliasA.id}/promote`)
      .set('x-oriachad', '1');
    expect(promoteRes.status).toBe(204);

    // Now adviser B finds it!
    expect(await service.resolve(b.user.id, 'HEADER', 'المعدل العام')).toBe('GENERAL_AVERAGE');
  });

  it('creating the same alias twice → 409 CONFLICT', async () => {
    await createCurrentYear(t);
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const first = await agent
      .post('/api/aliases')
      .set('x-oriachad', '1')
      .send({ kind: 'SUBJECT', raw: 'فيزياء', canonical: 'PHYSICS' });
    expect(first.status).toBe(201);

    // Second with slightly different tatweel/spelling that normalizes to the same key
    const second = await agent
      .post('/api/aliases')
      .set('x-oriachad', '1')
      .send({ kind: 'SUBJECT', raw: 'فيزيـــاء', canonical: 'PHYSICS' });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('CONFLICT');
  });

  it('expectOwnerIsolation on DELETE', async () => {
    await expectOwnerIsolation(t, {
      async create(agent) {
        const res = await agent
          .post('/api/aliases')
          .set('x-oriachad', '1')
          .send({ kind: 'CLASS', raw: '1م1', canonical: '1AM1' });
        expect(res.status).toBe(201);
        return res.body.id;
      },
      read(agent, id) {
        return agent.delete(`/api/aliases/${id}`).set('x-oriachad', '1');
      },
    });
  });
});
