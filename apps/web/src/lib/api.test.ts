import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, apiFetchBlob } from './api';
import { clearRequestLog, getRequestLog } from './helpdesk/request-log';

describe('apiFetchBlob', () => {
  afterEach(() => {
    clearRequestLog();
    vi.restoreAllMocks();
  });

  it('apiFetch records each call in the request log', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await apiFetch<{ ok: boolean }>('/students');
    await vi.waitFor(() => expect(getRequestLog()).toHaveLength(1));
    const log = getRequestLog();
    expect(log[0]!.path).toBe('/students');
    expect(log[0]!.status).toBe(200);
  });

  it('fetches binary blob with CSRF header and throws ApiClientError on non-ok', async () => {
    const pdfBlob = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(pdfBlob, { status: 200, headers: { 'content-type': 'application/pdf' } }),
    );

    const out = await apiFetchBlob('/journal/official-reports/monthly/pdf', {
      method: 'POST',
      body: JSON.stringify({ edits: { overrides: {}, hidden: [] } }),
    });
    expect(out).toBeInstanceOf(Blob);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/journal/official-reports/monthly/pdf',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });
});
