import type { GroupView } from '@oriachad/shared';

export type GroupSessionItem = GroupView['sessions'][number];
export type GroupMemberItem = GroupView['members'][number];

/** Compute overall attendance percentage across all DONE sessions. */
export function computeOverallAttendancePct(sessions: GroupSessionItem[]): number | null {
  const done = sessions.filter((s) => s.status === 'DONE');
  let total = 0;
  let present = 0;
  for (const s of done) {
    for (const a of s.attendance) {
      total += 1;
      if (a.present) present += 1;
    }
  }
  if (total === 0) return null;
  return Math.round((present / total) * 100);
}

/** Compute attendance percentage for a single student across DONE sessions. */
export function computeStudentAttendancePct(
  studentId: number,
  doneSessions: GroupSessionItem[],
): number | null {
  let total = 0;
  let present = 0;
  for (const s of doneSessions) {
    const record = s.attendance.find((a) => a.studentId === studentId);
    if (!record) continue;
    total += 1;
    if (record.present) present += 1;
  }
  if (total === 0) return null;
  return Math.round((present / total) * 100);
}

/** Format an ISO date string as short Arabic day + month (e.g. "12 نوفمبر"). */
export function formatShortArabicDate(raw: string | null): string {
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  try {
    return new Intl.DateTimeFormat('ar-DZ', {
      day: 'numeric',
      month: 'short',
    }).format(parsed);
  } catch {
    return raw;
  }
}

/** Summarize attendance for a DONE session header. */
export function formatSessionSummary(session: GroupSessionItem): string | null {
  if (session.status !== 'DONE' || session.attendance.length === 0) return null;
  const presentCount = session.attendance.filter((a) => a.present).length;
  if (presentCount === session.attendance.length) return 'الكل حاضر';
  return `${presentCount}/${session.attendance.length} حاضر`;
}
