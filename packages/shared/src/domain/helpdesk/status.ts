import { HelpdeskReportStatus } from '../../schemas/helpdesk';

export type HelpdeskStatusEvent = 'ADVISER_MESSAGE' | 'SUPPORT_MESSAGE' | 'SOLVE' | 'REOPEN';

/** Compute the next status for a helpdesk report given an actor event. */
export function nextReportStatus(
  current: HelpdeskReportStatus,
  event: HelpdeskStatusEvent,
): HelpdeskReportStatus {
  if (event === 'SOLVE') return HelpdeskReportStatus.SOLVED;
  if (event === 'REOPEN') return HelpdeskReportStatus.OPEN;
  if (current === HelpdeskReportStatus.SOLVED) return HelpdeskReportStatus.SOLVED;
  if (event === 'ADVISER_MESSAGE') return HelpdeskReportStatus.OPEN;
  return HelpdeskReportStatus.ANSWERED;
}
