'use client';

import Link from 'next/link';
import { ControlPanel } from '@/components/odoo/ControlPanel';

const ANALYSES = [
  {
    href: '/analyses/past-schooling',
    titleAr: 'الماضي الدراسي',
    descriptionAr:
      'نتائج السنة الماضية لتلاميذ هذه السنة: من يحتاج إلى متابعة منذ سبتمبر، حسب التشخيص.',
    available: true,
  },
  {
    href: '/analyses/term-analysis',
    titleAr: 'تحليل النتائج',
    descriptionAr: 'تحليل نتائج الفصل واكتشاف الفروق والتحصيل.',
    available: true,
  },
  {
    href: '/orientation/pre',
    titleAr: 'التوجيه المسبق',
    descriptionAr: 'اقتراح الشعب والمسارات حسب الرغبات والمعدلات.',
    available: true,
  },
  {
    href: '/orientation/progressive',
    titleAr: 'التوجيه التدريجي',
    descriptionAr: 'متابعة تطور مسار التلاميذ بين المحطتين، تاريخ الرغبات، وقائمة التدخل.',
    available: true,
  },
  {
    href: '/analyses/educational-organization',
    titleAr: 'التنظيم التربوي',
    descriptionAr: 'عدد الأقسام المطلوبة وتقدير الخريطة التربوية للسنة القادمة.',
    available: true,
  },
];

/** مركز التوجيه: every analysis has its own page, usable with or without a task. */
export default function OrientationCentrePage() {
  return (
    <div className="space-y-4">
      <h1 className="sr-only">مركز التوجيه</h1>
      <ControlPanel breadcrumbs={[{ label: 'مركز التوجيه' }]} />

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        {ANALYSES.map((a) => (
          <li key={a.titleAr}>
            <Link
              href={a.href}
              aria-disabled={!a.available}
              className={`block p-5 border border-border rounded-xl bg-card shadow-2xs h-full transition-colors ${
                a.available
                  ? 'hover:border-primary/50 hover:shadow-xs'
                  : 'opacity-60 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground text-base">{a.titleAr}</span>
                {!a.available && (
                  <span className="text-[11px] font-medium bg-muted px-2 py-0.5 rounded text-muted-foreground">
                    قريبًا
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{a.descriptionAr}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
