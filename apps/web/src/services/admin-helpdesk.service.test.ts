import { afterEach, describe, expect, it, vi } from 'vitest';
import { HelpdeskReportStatus } from '@oriachad/shared';
import { adminHelpdeskService } from './admin-helpdesk.service';

describe('adminHelpdeskService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('listReports builds the query string from filters', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ items: [], total: 0 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const res = await adminHelpdeskService.listReports({
      archived: false,
      status: HelpdeskReportStatus.OPEN,
      errorCode: 'UNKNOWN',
      route: '/data/grades',
      page: 2,
      pageSize: 25,
    });
    expect(res).toEqual({ items: [], total: 0 });
    const [url] = fetchMock.mock.calls[0]!;
    expect(url).toContain('/api/admin/helpdesk/reports?');
    expect(url).toContain('archived=0');
    expect(url).toContain('status=OPEN');
    expect(url).toContain('errorCode=UNKNOWN');
    expect(url).toContain('route=%2Fdata%2Fgrades');
    expect(url).toContain('page=2');
  });
});
