import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CaptureLevel } from '@oriachad/shared';
import {
  clearRequestLog,
  getRequestLog,
  recordRequest,
  setCaptureLevel,
} from './request-log';

describe('request-log', () => {
  beforeEach(() => {
    clearRequestLog();
    setCaptureLevel(CaptureLevel.FULL);
  });

  it('keeps only the last 30 requests', async () => {
    for (let i = 0; i < 35; i++) {
      await recordRequest(
        `/students/${i}`,
        undefined,
        new Response(null, { status: 200 }),
        1000 + i,
      );
    }
    const log = getRequestLog();
    expect(log).toHaveLength(30);
    expect(log[0]!.path).toBe('/students/5');
    expect(log[29]!.path).toBe('/students/34');
  });

  it('FULL records the JSON response body, TECHNICAL does not', async () => {
    await recordRequest(
      '/students',
      undefined,
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
      1000,
    );
    expect(getRequestLog()[0]!.responseBody).toEqual({ ok: true });

    clearRequestLog();
    setCaptureLevel(CaptureLevel.TECHNICAL);
    await recordRequest(
      '/students',
      undefined,
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
      1000,
    );
    expect('responseBody' in getRequestLog()[0]!).toBe(false);
  });

  it('skips /helpdesk paths', async () => {
    await recordRequest(
      '/helpdesk/reports',
      undefined,
      new Response(null, { status: 200 }),
      1000,
    );
    expect(getRequestLog()).toHaveLength(0);
  });

  it('a failing body read does not throw', async () => {
    const broken = {
      status: 500,
      ok: false,
      headers: new Headers({ 'content-type': 'application/json' }),
      clone: () => ({
        json: () => Promise.reject(new Error('stream broken')),
      }),
    } as unknown as Response;

    await expect(recordRequest('/students', undefined, broken, 1000)).resolves.toBeUndefined();
    expect(getRequestLog()).toHaveLength(1);
    expect(getRequestLog()[0]!.status).toBe(500);
  });

  it('never clones a non-JSON response (downloads) and leaves JSON bodies readable', async () => {
    const pdf = new Response(new Blob(['%PDF-']), { headers: { 'content-type': 'application/pdf' } });
    const cloneSpy = vi.spyOn(pdf, 'clone');
    await recordRequest('/reports/1.pdf', undefined, pdf, Date.now());
    expect(cloneSpy).not.toHaveBeenCalled();
    expect(pdf.bodyUsed).toBe(false);

    const json = new Response(JSON.stringify({ ok: true }), {
      headers: { 'content-type': 'application/json' },
    });
    await recordRequest('/students', undefined, json, Date.now());
    await expect(json.json()).resolves.toEqual({ ok: true });
  });
});
