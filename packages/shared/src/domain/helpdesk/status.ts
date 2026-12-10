import { HelpdeskReportStatus } from '../../schemas/helpdesk';

export type HelpdeskStatusEvent = 'ADVISER_MESSAGE' | 'SUPPORT_MESSAGE' | 'SOLVE' | 'REOPEN';

/**
 * Compute the next status for a helpdesk report given an actor event.
 * Only support actions change the status (user decision, 2026-12-10): an adviser's
 * message keeps the current status; the admin sees it through the unread marker.
 */
export function nextReportStatus(
  current: HelpdeskReportStatus,
  event: HelpdeskStatusEvent,
): HelpdeskReportStatus {
  if (event === 'ADVISER_MESSAGE') return current;
  if (event === 'SOLVE') return HelpdeskReportStatus.SOLVED;
  if (event === 'REOPEN') return HelpdeskReportStatus.OPEN;
  if (current === HelpdeskReportStatus.SOLVED) return HelpdeskReportStatus.SOLVED;
  return HelpdeskReportStatus.ANSWERED;
}
