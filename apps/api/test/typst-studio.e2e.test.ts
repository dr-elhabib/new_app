import type { RenderedDocumentView } from '@oriachad/shared';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { samples } from './support/sample-files';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

const EDITS = { overrides: {}, hidden: [] };
/** The JSON body limit of the studio and official-report render routes (2 MiB). */
const RENDER_BODY_LIMIT = 2 * 1024 * 1024;
/** Express's default JSON body limit, kept on every other route (100 KiB). */
const DEFAULT_BODY_LIMIT = 100 * 1024;

/** A studio post whose JSON body is about `bytes` long (Arabic letters are 2 bytes in UTF-8). */
function studioBody(template: string, bytes: number) {
  return { template, data: { items: [], padding: 'ع'.repeat(Math.floor(bytes / 2)) }, edits: EDITS };
}

describe('POST /api/typst/(render|pdf)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    await createCurrentYear(t);
  });

  async function loginNewAdviser(establishmentName = 'ثانوية الإدريسي'): Promise<Agent> {
    const estId = await createEstablishment(t.db, establishmentName, 'SECONDARY');
    const { user, password } = await createUser(t.db, { establishmentId: estId });
    return loginAgent(t, user.email, password);
  }

  describe('body size', () => {
    it('renders a 1.5 MB studio payload', async () => {
      const agent = await loginNewAdviser();

      const res = await agent.post('/api/typst/render').send(studioBody('cards-index', 1_500_000));

      expect(res.status).toBe(200);
      expect((res.body as RenderedDocumentView).pages.length).toBeGreaterThanOrEqual(1);
    });

    it('answers a 2.5 MB studio payload with VALIDATION, not a server error', async () => {
      const agent = await loginNewAdviser();

      for (const route of ['/api/typst/render', '/api/typst/pdf']) {
        const res = await agent.post(route).send(studioBody('cards-index', 2_500_000));

        expect(res.status, route).toBe(400);
        expect(res.body, route).toEqual({ code: 'VALIDATION', details: { maxBytes: RENDER_BODY_LIMIT } });
      }
    });

    it('answers a 2.5 MB official-report body with VALIDATION, not a server error', async () => {
      const agent = await loginNewAdviser();
      const body = { period: '2026-11', edits: { ...EDITS, padding: 'ع'.repeat(1_250_000) } };

      const res = await agent.post('/api/journal/official-reports/monthly/render').send(body);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ code: 'VALIDATION', details: { maxBytes: RENDER_BODY_LIMIT } });
    });

    it('keeps the default 100 kB limit on other routes, answered with VALIDATION', async () => {
      const agent = await loginNewAdviser();

      const res = await agent.post('/api/journal').send({ padding: 'x'.repeat(200_000) });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ code: 'VALIDATION', details: { maxBytes: DEFAULT_BODY_LIMIT } });
    });
  });

  describe('establishment logo', () => {
    const IMAGE_XOBJECT = '/Subtype /Image';

    async function setLogo(agent: Agent, bytes: Buffer): Promise<void> {
      const upload = await agent.post('/api/files?kind=IMAGE').set('x-oriachad', '1').attach('file', bytes, 'logo.png');
      expect(upload.status).toBe(201);
      const saved = await agent
        .put('/api/profile')
        .set('x-oriachad', '1')
        .send({ regime: 'EXTERNAT', logoFileId: (upload.body as { id: number }).id });
      expect(saved.status).toBe(200);
    }

    async function pdfText(agent: Agent, edits: object = EDITS): Promise<string> {
      const res = await agent
        .post('/api/typst/pdf')
        .buffer(true)
        .parse((resObj, cb) => {
          const chunks: Buffer[] = [];
          resObj.on('data', (c: Buffer) => chunks.push(c));
          resObj.on('end', () => cb(null, Buffer.concat(chunks)));
        })
        .send({ template: 'interviews-report', data: { items: [], total: 0 }, edits });
      expect(res.status).toBe(200);
      const pdf = res.body as Buffer;
      expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
      return pdf.toString('latin1');
    }

    it("prints the adviser's own logo, and no one else's", async () => {
      const owner = await loginNewAdviser('ثانوية الشعار');
      const other = await loginNewAdviser('ثانوية بلا شعار');
      await setLogo(owner, samples.pngImage);

      expect(await pdfText(owner)).toContain(IMAGE_XOBJECT);
      expect(await pdfText(other)).not.toContain(IMAGE_XOBJECT);
    });

    it('still renders without a logo, and when the layout hides it', async () => {
      const agent = await loginNewAdviser();

      expect(await pdfText(agent)).not.toContain(IMAGE_XOBJECT);

      await setLogo(agent, samples.pngImage);
      const hidden = { ...EDITS, layout: { fontSizePt: 11, margins: 'normal', lineLeading: 'normal', showLogo: false, showPageNumbers: true } };
      expect(await pdfText(agent, hidden)).not.toContain(IMAGE_XOBJECT);
    });

    it('still renders when the stored logo does not decode', async () => {
      const agent = await loginNewAdviser();
      await setLogo(agent, samples.png);

      expect(await pdfText(agent)).not.toContain(IMAGE_XOBJECT);
    });
  });

  describe('templates', () => {
    it.each(['oria', 'doc-theme', 'spike'])('answers 404 for the non-document template %s', async (template) => {
      const agent = await loginNewAdviser();

      const res = await agent.post('/api/typst/render').send({ template, data: {}, edits: EDITS });

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
    });
  });
});
