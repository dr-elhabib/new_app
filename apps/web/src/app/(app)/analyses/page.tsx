import Link from 'next/link';

const ANALYSES = [
  {
    href: '/analyses/past-schooling',
    titleAr: 'الماضي الدراسي',
    descriptionAr:
      'نتائج السنة الماضية لتلاميذ هذه السنة: من يحتاج إلى متابعة منذ سبتمبر، حسب التشخيص.',
    available: true,
  },
  {
    href: '/soon',
    titleAr: 'تحليل النتائج',
    descriptionAr: 'تحليل نتائج الفصل.',
    available: false,
  },
  {
    href: '/soon',
    titleAr: 'التوجيه المسبق',
    descriptionAr: 'اقتراح الشعب حسب الرغبات والمعدلات.',
    available: false,
  },
  {
    href: '/soon',
    titleAr: 'التنظيم التربوي',
    descriptionAr: 'عدد الأقسام المطلوبة للسنة القادمة.',
    available: false,
  },
];

/** مركز التوجيه: every analysis has its own page, usable with or without a task. */
export default function OrientationCentrePage() {
  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <h1 className="text-2xl font-bold border-b pb-4">مركز التوجيه</h1>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {ANALYSES.map((a) => (
          <li key={a.titleAr}>
            <Link
              href={a.href}
              aria-disabled={!a.available}
              className={`block p-5 border rounded-lg bg-card h-full ${a.available ? 'hover:bg-muted/40' : 'opacity-60'}`}
            >
              <div className="font-semibold">{a.titleAr}</div>
              <p className="text-sm text-muted-foreground mt-1">{a.descriptionAr}</p>
              {!a.available && <span className="text-xs">قريبًا</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
