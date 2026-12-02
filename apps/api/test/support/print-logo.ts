import type { Agent, Test } from 'supertest';
import { expect } from 'vitest';

/** What a PDF holds once it embeds an image (an image XObject). */
export const PDF_IMAGE_MARKER = '/Subtype /Image';

/** Uploads `bytes` as the adviser's IMAGE file and saves it as their establishment logo. */
export async function setEstablishmentLogo(agent: Agent, bytes: Buffer): Promise<void> {
  const upload = await agent.post('/api/files?kind=IMAGE').set('x-oriachad', '1').attach('file', bytes, 'logo.png');
  expect(upload.status).toBe(201);
  const saved = await agent
    .put('/api/profile')
    .set('x-oriachad', '1')
    .send({ regime: 'EXTERNAT', logoFileId: (upload.body as { id: number }).id });
  expect(saved.status).toBe(200);
}

/** Sends a PDF request, expects a PDF back, and returns its bytes as latin1 text. */
export async function pdfLatin1(request: Test, body: object): Promise<string> {
  const res = await request
    .buffer(true)
    .parse((resObj, cb) => {
      const chunks: Buffer[] = [];
      resObj.on('data', (c: Buffer) => chunks.push(c));
      resObj.on('end', () => cb(null, Buffer.concat(chunks)));
    })
    .send(body);
  expect(res.status).toBe(200);
  const pdf = res.body as Buffer;
  expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  return pdf.toString('latin1');
}
