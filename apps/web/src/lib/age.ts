/**
 * Whole completed years between `birthDate` (YYYY-MM-DD) and today.
 * Returns null for empty or invalid input.
 */
export function computeAgeYears(birthDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [y, m, d] = birthDate.split('-').map(Number);
  const dob = new Date(y!, m! - 1, d!);
  // Reject values that rolled over (e.g. 2020-13-40 → different month/day).
  if (dob.getFullYear() !== y || dob.getMonth() !== m! - 1 || dob.getDate() !== d) {
    return null;
  }
  const now = new Date();
  let age = now.getFullYear() - y!;
  const beforeBirthday =
    now.getMonth() < m! - 1 || (now.getMonth() === m! - 1 && now.getDate() < d!);
  if (beforeBirthday) age -= 1;
  return age < 0 ? null : age;
}
