/** Toast title after the offered specialties were saved. */
export function offerSavedMessage(filledClasses: number): string {
  return filledClasses > 0 ? `تم الحفظ — ${filledClasses} أقسام أخذت تخصصها تلقائيًا` : 'تم الحفظ';
}
