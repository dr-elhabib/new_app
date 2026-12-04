'use client';

import {
  BookOpen,
  Building2,
  ChevronDown,
  FileSpreadsheet,
  GraduationCap,
  LayoutGrid,
  User,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const FOLLOWUP_CARDS = [
  {
    icon: User,
    title: 'بطاقة متابعة التلميذ',
    desc: 'كل ما ينفذه التطبيق آليًا له علاقة بالتلميذ يظهر على هذه الصفحة ويمكن للمستشار الاستفادة من كل هذه المعلومات في مختلف اللقاءات التربوية والإدارية.',
  },
  {
    icon: Users,
    title: 'بطاقة متابعة القسم',
    desc: 'كل ما ينفذه التطبيق آليًا له علاقة بالقسم يظهر على هذه الصفحة ويمكن للمستشار الاستفادة من المعلومات في مختلف اللقاءات التربوية والإدارية.',
  },
  {
    icon: BookOpen,
    title: 'بطاقة المادة',
    desc: 'كل ما ينفذه التطبيق آليًا له علاقة بالمادة يظهر على هذه الصفحة ويمكن للمستشار الاستفادة من المعلومات في مختلف اللقاءات والتدخلات.',
  },
  {
    icon: LayoutGrid,
    title: 'بطاقة متابعة المستوى',
    desc: 'كل ما ينفذه التطبيق آليًا له علاقة بالمستوى يظهر على هذه الصفحة ويمكن للمستشار الاستفادة منها في مشاركاته المختلفة.',
  },
  {
    icon: GraduationCap,
    title: 'بطاقة متابعة الشعبة',
    desc: 'كل ما ينفذه التطبيق آليًا له علاقة بالشعبة يظهر على هذه الصفحة ويمكن للمستشار الاستفادة من المعلومات في اللقاءات التربوية والإدارية.',
  },
  {
    icon: Building2,
    title: 'بطاقة المؤسسة',
    desc: 'كل ما ينفذه التطبيق آليًا له علاقة بالمؤسسة يظهر على هذه الصفحة ويمكن للمستشار الاستفادة منها في جميع تدخلاته.',
  },
] as const;

const DOCUMENT_GROUPS = [
  {
    key: 'admin',
    title: 'الوثائق الإدارية',
    items: [
      '01 رأي التوجيه',
      'التقرير الشخصي',
      'التقرير السنوي',
      'بطاقة التوجيه لـ 04 م / 3 ث',
      'سجل المقابلات',
      'سجل المتابعة',
      'سجل النشاطات اليومية',
    ],
  },
  {
    key: 'dashboard',
    title: 'الوثائق الخاصة بلوحة القيادة',
    items: [
      'أوقات فراغ التلاميذ',
      'قائمة الأساتذة الرئيسيين',
      'قائمة الأساتذة منسقي المواد',
      'أوقات فراغ الأساتذة',
      'قائمة التلاميذ المعوزين',
      'قائمة التلاميذ ذوي الأمراض المزمنة',
      'قائمة التلاميذ الأيتام',
      'الحزمة الكاملة للبطاقات التقنية',
      'البرنامج السنوي',
    ],
  },
  {
    key: 'minutes',
    title: 'المحاضر والجلسات (Word / PDF)',
    subtitle: 'بصيغة قابلة للتعديل (Microsoft Word / docx + PDF)',
    items: [
      'وصل تسميع / معاينة وضعية التلميذ من خلال معالجة التوجيه لمستشار المتابعة الإرشادي التوجيهي',
      'المحضر النهائي لدراسة التوجيه المسبق',
      'المحضر النهائي لدراسة التوجيه التدريجي',
      'ترخيص عمل / ترخيص التغطية',
      'عرض حال نتائج التوجيه التقييمية',
      'المحضر النهائي لمشاركة المستشار في التنظيم التربوي والفريق التربوي واقتراح الخريطة التربوية',
    ],
  },
  {
    key: 'guides',
    title: 'أدلة وسندات الدعم والمساعدة',
    items: [
      'مجموعة من الأدلة والسندات التي تساعد المستشار في تقديم الدعم والمساعدة، مفصلة حسب كل صعوبة أو تدخل إرشادي.',
    ],
  },
] as const;

export default function OutputsPage() {
  const [openGroup, setOpenGroup] = useState<string>('admin');

  return (
    <>
      <section className="bg-primary py-16 text-center text-primary-foreground sm:py-20">
        <div className="mx-auto max-w-3xl space-y-4 px-4 sm:px-6">
          <Badge className="bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/20">
            مخرجات متنوعة
          </Badge>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">مخرجات التطبيق</h1>
          <p className="text-sm text-primary-foreground/85 sm:text-base">
            اكتشف القوة التي يمنحها لك أوريٌاشاد في تحويل البيانات إلى معلومات قيمة وقابلة للتنفيذ
          </p>
        </div>
      </section>

      <section className="bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl space-y-3 text-center">
            <Badge variant="secondary" className="text-primary">
              بطاقات المتابعة
            </Badge>
            <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              بطاقات المتابعة والتواصل الإرشادي
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              أي نشاط يقوم المستشار بتنفيذه ينتج عنه معالجة آلية تظهر نتائجها في بطاقات المتابعة
              لتوفير بيانات جاهزة للتواصل المهني.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FOLLOWUP_CARDS.map(({ icon: Icon, title, desc }) => (
              <Card key={title} className="space-y-3 border-border/80 p-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="font-display text-lg font-bold text-foreground">{title}</h3>
                <p className="text-sm leading-7 text-muted-foreground">{desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-10 max-w-2xl space-y-3 text-center">
            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
              الوثائق والسجلات
            </Badge>
            <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              الوثائق المطبوعة
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              جميع الوثائق التي يعمل التطبيق على إخراجها بالمعلومات المنجزة لتكون جاهزة للطباعة
              والتصدير.
            </p>
          </div>

          <div className="space-y-3">
            {DOCUMENT_GROUPS.map((group) => {
              const isOpen = openGroup === group.key;
              return (
                <Card key={group.key} className="overflow-hidden border-border/80">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenGroup(isOpen ? '' : group.key)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start font-display text-base font-bold text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex items-center gap-2.5">
                      <FileSpreadsheet aria-hidden="true" className="size-4 text-primary" />
                      <span>{group.title}</span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        'size-4 shrink-0 text-muted-foreground transition-transform',
                        isOpen && 'rotate-180',
                      )}
                    />
                  </button>
                  {isOpen ? (
                    <div className="border-t border-border/70 bg-muted/20 px-5 py-4 text-sm text-muted-foreground">
                      {'subtitle' in group && group.subtitle ? (
                        <p className="mb-3 font-medium text-primary">{group.subtitle}</p>
                      ) : null}
                      <ul className="list-disc space-y-2 ps-5">
                        {group.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
