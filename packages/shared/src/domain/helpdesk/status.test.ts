import { describe, expect, it } from 'vitest';
import { HelpdeskReportStatus } from '../../schemas/helpdesk';
import { nextReportStatus } from './status';

describe('nextReportStatus', () => {
  it('transitions across all status events as specified', () => {
    expect(nextReportStatus(HelpdeskReportStatus.OPEN, 'SUPPORT_MESSAGE')).toBe(
      HelpdeskReportStatus.ANSWERED,
    );
    expect(nextReportStatus(HelpdeskReportStatus.ANSWERED, 'ADVISER_MESSAGE')).toBe(
      HelpdeskReportStatus.OPEN,
    );
    expect(nextReportStatus(HelpdeskReportStatus.SOLVED, 'ADVISER_MESSAGE')).toBe(
      HelpdeskReportStatus.SOLVED,
    );
    expect(nextReportStatus(HelpdeskReportStatus.SOLVED, 'REOPEN')).toBe(
      HelpdeskReportStatus.OPEN,
    );
    expect(nextReportStatus(HelpdeskReportStatus.SOLVED, 'SUPPORT_MESSAGE')).toBe(
      HelpdeskReportStatus.SOLVED,
    );
    expect(nextReportStatus(HelpdeskReportStatus.OPEN, 'SOLVE')).toBe(
      HelpdeskReportStatus.SOLVED,
    );
    expect(nextReportStatus(HelpdeskReportStatus.ANSWERED, 'SOLVE')).toBe(
      HelpdeskReportStatus.SOLVED,
    );
  });
});
