import type { SetupChecklist } from '@oriachad/shared';
import Link from 'next/link';

const STEPS: Array<{ key: keyof SetupChecklist; labelAr: string; href: string }> = [
  { key: 'profile', labelAr: 'ملف المؤسسة', href: '/profile' },
  { key: 'staff', labelAr: 'الموظفون', href: '/profile' },
  { key: 'students', labelAr: 'التلاميذ', href: '/students' },
  { key: 'classes', labelAr: 'تفاصيل الأقسام', href: '/classes' },
  { key: 'professors', labelAr: 'الأساتذة', href: '/professors' },
  { key: 'yearProgram', labelAr: 'برنامج السنة', href: '/program/year' },
];

/** The setup checklist banner (2.20): hidden once all six steps are done. */
export function SetupWizard({ setup }: { setup: SetupChecklist }) {
  const done = STEPS.filter((s) => setup[s.key]).length;
  const next = STEPS.find((s) => !setup[s.key]);
  if (!next) return null;

  return (
    <section
      aria-label="معالج الانطلاق"
      className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">معالج الانطلاق</h2>
        <span className="text-sm">أنجزت {done} من {STEPS.length}</span>
      </div>
      <p className="mt-1 text-sm">
        الخطوة التالية: <strong>{next.labelAr}</strong>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {STEPS.map((s) => (
          <span
            key={s.key}
            className={`rounded-full px-2.5 py-1 text-xs ${
              setup[s.key]
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-white/70 text-amber-900'
            }`}
          >
            {setup[s.key] ? '✓' : '○'} {s.labelAr}
          </span>
        ))}
      </div>
      <Link
        href={next.href}
        className="mt-3 inline-block rounded-md bg-amber-600 px-4 py-2 text-sm text-white hover:bg-amber-700"
      >
        ابدأ الآن
      </Link>
    </section>
  );
}
