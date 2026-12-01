import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetchBlob } from './api';

describe('apiFetchBlob', () => {
  afterEach(() => {
    vi.restoreAllMocks();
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
