import type { RenderedDocumentView, RichText } from '@oriachad/shared';
import type { Agent } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { PDF_IMAGE_MARKER, pdfLatin1, setEstablishmentLogo } from './support/print-logo';
import { samples } from './support/sample-files';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

const EMPTY_BODY = { edits: { overrides: {}, hidden: [] } };
const plain = (text: string): RichText => [{ kind: 'p', runs: [{ text }] }];

describe('POST /api/journal/official-reports/:kind/(render|pdf)', () => {
  let t: TestApp;
  let currentYearId: number;
  let previousYearId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    const years = await createCurrentYear(t);
    currentYearId = years.currentId;
    previousYearId = years.pastId;
  });

  async function loginNewAdviser(establishmentName: string): Promise<Agent> {
    const estId = await createEstablishment(t.db, establishmentName, 'SECONDARY');
    const { user, password } = await createUser(t.db, { establishmentId: estId });
    return loginAgent(t, user.email, password);
  }

  it('renders SVG pages, field boxes, and defaults', async () => {
    const agent = await loginNewAdviser('ثانوية النجاح');
    const res = await agent
      .post('/api/journal/official-reports/monthly/render')
      .send({ period: '2026-11', ...EMPTY_BODY });

    expect(res.status).toBe(200);
    const body = res.body as RenderedDocumentView;
    expect(body.pages.length).toBeGreaterThanOrEqual(1);
    expect(body.pages[0]).toContain('<svg');
    expect(body.fields.length).toBeGreaterThan(0);
    expect(body.defaults['title.main']).toEqual(plain('تقرير نشاطات لشهر "نوفمبر 2026"'));
    expect(body.defaults['cover.establishment']).toEqual(plain('ثانوية النجاح'));
  });

  it('returns PDF bytes with Content-Type and Content-Disposition', async () => {
    const agent = await loginNewAdviser('ثانوية الأمل');
    const res = await agent
      .post('/api/journal/official-reports/monthly/pdf')
      .buffer(true)
      .parse((resObj, cb) => {
        const chunks: Buffer[] = [];
        resObj.on('data', (c: Buffer) => chunks.push(c));
        resObj.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .send({ period: '2026-11', ...EMPTY_BODY });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toContain('attachment; filename*=UTF-8');
    expect((res.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it("prints the adviser's own logo, and still renders without one", async () => {
    const owner = await loginNewAdviser('ثانوية الشعار');
    const other = await loginNewAdviser('ثانوية بلا شعار');
    const pdf = (agent: Agent) => pdfLatin1(agent.post('/api/journal/official-reports/monthly/pdf'), { period: '2026-11', ...EMPTY_BODY });

    expect(await pdf(owner)).not.toContain(PDF_IMAGE_MARKER);

    await setEstablishmentLogo(owner, samples.pngImage);
    expect(await pdf(owner)).toContain(PDF_IMAGE_MARKER);
    expect(await pdf(other)).not.toContain(PDF_IMAGE_MARKER);
  });

  it('leaves the logo out when the layout hides it or it does not decode', async () => {
    const agent = await loginNewAdviser('ثانوية الشعار');
    const pdf = (edits: object) =>
      pdfLatin1(agent.post('/api/journal/official-reports/monthly/pdf'), { period: '2026-11', edits });
    const hidden = { fontSizePt: 11, margins: 'normal', lineLeading: 'normal', showLogo: false, showPageNumbers: true };

    await setEstablishmentLogo(agent, samples.pngImage);
    expect(await pdf({ ...EMPTY_BODY.edits, layout: hidden })).not.toContain(PDF_IMAGE_MARKER);

    await setEstablishmentLogo(agent, samples.png);
    expect(await pdf(EMPTY_BODY.edits)).not.toContain(PDF_IMAGE_MARKER);
  });

  it('returns 404 for unknown report kind', async () => {
    const agent = await loginNewAdviser('ثانوية 1');
    const res = await agent.post('/api/journal/official-reports/weekly/render').send(EMPTY_BODY);
    expect(res.status).toBe(404);
  });

  it('returns 400 for invalid body', async () => {
    const agent = await loginNewAdviser('ثانوية 1');
    const res = await agent.post('/api/journal/official-reports/monthly/render').send({});
    expect(res.status).toBe(400);
  });

  it('rejects block content on inline fields with 400', async () => {
    const agent = await loginNewAdviser('ثانوية 1');
    const res = await agent.post('/api/journal/official-reports/monthly/render').send({
      period: '2026-11',
      edits: {
        overrides: {
          'title.main': [{ kind: 'li', runs: [{ text: 'قائمة غير مسموحة' }] }],
        },
        hidden: [],
      },
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  it('isolates tenant data between advisers (adviser B sees own establishment)', async () => {
    const agentA = await loginNewAdviser('ثانوية أ');
    const agentB = await loginNewAdviser('ثانوية ب');

    const resA = await agentA.post('/api/journal/official-reports/monthly/render').send(EMPTY_BODY);
    const resB = await agentB.post('/api/journal/official-reports/monthly/render').send(EMPTY_BODY);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect((resA.body as RenderedDocumentView).defaults['cover.establishment']).toEqual(plain('ثانوية أ'));
    expect((resB.body as RenderedDocumentView).defaults['cover.establishment']).toEqual(plain('ثانوية ب'));
    expect(JSON.stringify(resB.body)).not.toContain('ثانوية أ');
  });

  it('accepts x-school-year header for previous year like GET', async () => {
    expect(currentYearId).not.toBe(previousYearId);
    const agent = await loginNewAdviser('ثانوية السنة الماضية');
    const res = await agent
      .post('/api/journal/official-reports/annual/render')
      .set('x-school-year', String(previousYearId))
      .send(EMPTY_BODY);

    expect(res.status).toBe(200);
    expect((res.body as RenderedDocumentView).pages.length).toBeGreaterThanOrEqual(1);
  });
});
