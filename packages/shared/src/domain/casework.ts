export const PARENT_INTERVIEW_PREFIX = '[مقابلة مع ولي الأمر]';

export function formatInterviewNumber(yearLabel: string, n: number): string {
  return `${yearLabel}-${String(n).padStart(3, '0')}`;
}

/**
 * Determines whether an interview is with a parent/guardian.
 * Respects explicit model flag `withParent`, or checks the structured prefix tag `[مقابلة مع ولي الأمر]`.
 * Never does loose substring matching on free-text user notes (clean-code-frontend §9).
 */
export function isParentInterview(item: { notes?: string | null; withParent?: boolean }): boolean {
  if (typeof item.withParent === 'boolean') {
    return item.withParent;
  }
  const n = (item.notes ?? '').trim();
  return n.startsWith(PARENT_INTERVIEW_PREFIX) || n === 'مقابلة مع ولي الأمر';
}
