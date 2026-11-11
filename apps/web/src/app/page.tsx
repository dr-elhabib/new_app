import { SchoolType } from '@oriachad/shared';

/**
 * Placeholder landing page for the foundation release. The real home is the
 * school-type-and-role menu (task 1.9) and the Today page (4.1); this just
 * confirms the stack is wired end to end.
 */
const MENU_BY_SCHOOL_TYPE: Record<SchoolType, string[]> = {
  [SchoolType.PRIMARY]: ['الرئيسية', 'التلاميذ', 'تحليل النتائج', 'مسار المتابعة', 'الوثائق'],
  [SchoolType.MIDDLE]: [
    'الرئيسية',
    'التلاميذ',
    'البرنامج',
    'المقابلات',
    'مركز التوجيه',
    'المجالس',
    'الوثائق',
  ],
  [SchoolType.SECONDARY]: [
    'الرئيسية',
    'التلاميذ',
    'البرنامج',
    'المقابلات',
    'مركز التوجيه',
    'المجالس',
    'التسجيلات الجامعية',
    'الوثائق',
  ],
};

export default function HomePage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <header className="mb-10">
        <h1 className="text-3xl font-bold text-brand">أوريٌاشاد 2</h1>
        <p className="mt-2 text-slate-600">منصة مستشار التوجيه والإرشاد المدرسي — نسخة الأساس.</p>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        {Object.entries(MENU_BY_SCHOOL_TYPE).map(([type, items]) => (
          <div key={type} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-semibold text-brand-dark">{schoolTypeLabel(type as SchoolType)}</h2>
            <ul className="space-y-1 text-sm text-slate-700">
              {items.map((it) => (
                <li key={it} className="rounded px-2 py-1 hover:bg-slate-50">
                  {it}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}

function schoolTypeLabel(t: SchoolType): string {
  switch (t) {
    case SchoolType.PRIMARY:
      return 'الابتدائي';
    case SchoolType.MIDDLE:
      return 'المتوسط';
    case SchoolType.SECONDARY:
      return 'الثانوي';
  }
}
