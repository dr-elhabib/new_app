import type { SetupChecklist } from '@oriachad/shared';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const STEPS: Array<{ key: keyof SetupChecklist; labelAr: string; href: string }> = [
  { key: 'profile', labelAr: 'ملف المؤسسة', href: '/establishment' },
  { key: 'staff', labelAr: 'الموظفون', href: '/establishment' },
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
    <Card
      role="region"
      aria-label="معالج الانطلاق"
      className="border-amber-200 bg-amber-50 p-4 text-amber-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display font-semibold">معالج الانطلاق</h2>
        <span className="text-sm">
          أنجزت {done} من {STEPS.length}
        </span>
      </div>
      <p className="mt-1 text-sm">
        الخطوة التالية: <strong>{next.labelAr}</strong>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {STEPS.map((s) => (
          <Badge
            key={s.key}
            variant={setup[s.key] ? 'success' : 'outline'}
            className={setup[s.key] ? '' : 'border-amber-200 bg-white/70 text-amber-900'}
          >
            {setup[s.key] ? '✓' : '○'} {s.labelAr}
          </Badge>
        ))}
      </div>
      <Button asChild className="mt-3 bg-amber-600 text-white hover:bg-amber-700">
        <Link href={next.href}>ابدأ الآن</Link>
      </Button>
    </Card>
  );
}
