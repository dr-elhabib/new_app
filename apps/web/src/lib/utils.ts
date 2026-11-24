import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function getInitials(name?: string | null, isGroup?: boolean): string {
  if (!name) return isGroup ? 'ف.ج' : 'ت';
  if (isGroup) return 'ف.ج';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    if (/^[A-Za-z0-9]/.test(parts[0]!)) {
      return parts[0]!.slice(0, 2).toUpperCase();
    }
    return parts[0]!.slice(0, 2);
  }
  const first = parts[0]![0] || '';
  const last = parts[parts.length - 1]![0] || '';
  if (/^[A-Za-z]/.test(first) && /^[A-Za-z]/.test(last)) {
    return `${first}${last}`.toUpperCase();
  }
  return `${first}.${last}`;
}
