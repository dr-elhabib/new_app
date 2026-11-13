export function formatInterviewNumber(yearLabel: string, n: number): string {
  return `${yearLabel}-${String(n).padStart(3, '0')}`;
}
