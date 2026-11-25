import { createHash } from 'node:crypto';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { createTestApp, type TestApp } from './support/app';
import { expectOwnerIsolation } from './support/isolation';
import { createEstablishment, createUser, loginAgent } from './support/users';

const FIXTURES_DIR = path.resolve(__dirname, 'fixtures');

describe('files (uploads and owner-scoped downloads)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
  });

  it('upload tiny.pdf as ATTESTATION → 201, sha256 matches', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const filePath = path.join(FIXTURES_DIR, 'tiny.pdf');
    const res = await agent
      .post('/api/files?kind=ATTESTATION')
      .set('x-oriachad', '1')
      .attach('file', filePath);

    expect(res.status).toBe(201);
    expect(res.body.kind).toBe('ATTESTATION');
    expect(res.body.mime).toBe('application/pdf');

    const expectedHash = createHash('sha256')
      .update(await import('node:fs/promises').then((fs) => fs.readFile(filePath)))
      .digest('hex');
    expect(res.body.sha256).toBe(expectedHash);

    // Download matches
    const dl = await agent.get(`/api/files/${res.body.id}`);
    expect(dl.status).toBe(200);
    expect(dl.headers['content-type']).toBe('application/pdf');
    expect(dl.headers['content-disposition']).toMatch(/^attachment;/);
    expect(dl.headers['content-disposition']).toContain('tiny.pdf');

    // Inline preview
    const preview = await agent.get(`/api/files/${res.body.id}?inline=1`);
    expect(preview.status).toBe(200);
    expect(preview.headers['content-type']).toBe('application/pdf');
    expect(preview.headers['content-disposition']).toMatch(/^inline;/);
    expect(preview.headers['content-disposition']).toContain('tiny.pdf');
  });

  it('fake.pdf → UPLOAD_TYPE_NOT_ALLOWED', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const res = await agent
      .post('/api/files?kind=ATTESTATION')
      .set('x-oriachad', '1')
      .attach('file', path.join(FIXTURES_DIR, 'fake.pdf'));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('UPLOAD_TYPE_NOT_ALLOWED');
  });

  it('xlsx as IMAGE → UPLOAD_TYPE_NOT_ALLOWED', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const res = await agent
      .post('/api/files?kind=IMAGE')
      .set('x-oriachad', '1')
      .attach('file', path.join(FIXTURES_DIR, 'tiny.xlsx'));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('UPLOAD_TYPE_NOT_ALLOWED');
  });

  it('MAX_UPLOAD_BYTES+1 bytes → UPLOAD_TOO_LARGE', async () => {
    // The limit is read once at start-up, so the test sends one byte more than the configured limit
    // (it used to change process.env after the app had loaded, which changed nothing).
    const limit = loadEnv().MAX_UPLOAD_BYTES;
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const tooLarge = Buffer.concat([Buffer.from('%PDF-1.4\n', 'latin1'), Buffer.alloc(limit + 1 - 9)]);
    expect(tooLarge.length).toBe(limit + 1);
    const res = await agent
      .post('/api/files?kind=ATTESTATION')
      .set('x-oriachad', '1')
      .attach('file', tooLarge, 'test.pdf');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('UPLOAD_TOO_LARGE');
  });

  it('file named شهادة.pdf → originalName === "شهادة.pdf"', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    const res = await agent
      .post('/api/files?kind=ATTESTATION')
      .set('x-oriachad', '1')
      .attach('file', path.join(FIXTURES_DIR, 'tiny.pdf'), 'شهادة.pdf');

    expect(res.status).toBe(201);
    expect(res.body.originalName).toBe('شهادة.pdf');

    const dl = await agent.get(`/api/files/${res.body.id}`);
    expect(dl.status).toBe(200);
    expect(decodeURIComponent(dl.headers['content-disposition'] ?? '')).toContain('شهادة.pdf');
  });

  it('PENDING user can upload', async () => {
    const { user, password } = await createUser(t.db, { status: 'PENDING' });
    const agent = await loginAgent(t, user.email, password);

    const res = await agent
      .post('/api/files?kind=ATTESTATION')
      .set('x-oriachad', '1')
      .attach('file', path.join(FIXTURES_DIR, 'tiny.pdf'));

    expect(res.status).toBe(201);
  });

  it('expectOwnerIsolation (adviser B → 404)', async () => {
    await expectOwnerIsolation(t, {
      async create(agent) {
        const res = await agent
          .post('/api/files?kind=ATTESTATION')
          .set('x-oriachad', '1')
          .attach('file', path.join(FIXTURES_DIR, 'tiny.pdf'));
        expect(res.status).toBe(201);
        return res.body.id;
      },
      read(agent, id) {
        return agent.get(`/api/files/${id}`);
      },
    });
  });

  it('admin can read an ATTESTATION but not an IMAGE of an adviser', async () => {
    const establishmentId = await createEstablishment(t.db);
    const adviser = await createUser(t.db, { establishmentId });
    const admin = await createUser(t.db, { role: 'ADMIN', schoolType: null });

    const adviserAgent = await loginAgent(t, adviser.user.email, adviser.password);
    const adminAgent = await loginAgent(t, admin.user.email, admin.password);

    // Adviser uploads attestation and image
    const attRes = await adviserAgent
      .post('/api/files?kind=ATTESTATION')
      .set('x-oriachad', '1')
      .attach('file', path.join(FIXTURES_DIR, 'tiny.pdf'));
    expect(attRes.status).toBe(201);

    const imgRes = await adviserAgent
      .post('/api/files?kind=IMAGE')
      .set('x-oriachad', '1')
      .attach('file', path.join(FIXTURES_DIR, 'tiny.png'));
    expect(imgRes.status).toBe(201);

    // Admin reads attestation → 200
    const adminAtt = await adminAgent.get(`/api/files/${attRes.body.id}`);
    expect(adminAtt.status).toBe(200);

    // Admin tries to read image → 404
    const adminImg = await adminAgent.get(`/api/files/${imgRes.body.id}`);
    expect(adminImg.status).toBe(404);
    expect(adminImg.body.code).toBe('NOT_FOUND');
  });
});
