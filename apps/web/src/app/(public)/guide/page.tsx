'use client';

import {
  ArrowLeft,
  BookOpen,
  Calendar,
  FileText,
  Headphones,
  HelpCircle,
  Mail,
  Phone,
  PlayCircle,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

const HELP_TOPICS = [
  {
    icon: UserPlus,
    title: 'تسجيل بيانات التلاميذ والمؤسسة',
    desc: 'شرح كيفية تسجيل وإدخال بيانات التلاميذ والمعلومات الخاصة بالمؤسسة التعليمية.',
  },
  {
    icon: FileText,
    title: 'إجراء متابعة',
    desc: 'شرح كيفية متابعة التلاميذ وتسجيل الملاحظات والتقييمات.',
  },
  {
    icon: Calendar,
    title: 'إعداد البرنامج السنوي',
    desc: 'خطوات إعداد وتنظيم البرنامج السنوي للنشاطات التوجيهية.',
  },
  {
    icon: BookOpen,
    title: 'البطاقات التقنية',
    desc: 'شرح استخدام البطاقات التقنية وتخصيصها حسب احتياجاتك.',
  },
  {
    icon: PlayCircle,
    title: 'تنفيذ النشاطات',
    desc: 'كيفية تنفيذ وتوثيق النشاطات التوجيهية والإرشادية المختلفة.',
  },
  {
    icon: Video,
    title: 'تسجيل وإجراء حصة إعلامية',
    desc: 'خطوات تسجيل وإجراء الحصص الإعلامية للتلاميذ.',
  },
  {
    icon: Users,
    title: 'إجراء مقابلة',
    desc: 'شرح كيفية إجراء وتوثيق المقابلات الإرشادية الفردية والجماعية.',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'كيف يمكنني استيراد البيانات من ملف الرقمنة؟',
    a: 'يمكنك ذلك بسهولة عبر تحميل ملف Excel المستخرج من الرقمنة إلى قسم الإعدادات في التطبيق. يدعم التطبيق استيراد البيانات جماعيًا حسب نموذج الأرضية الرقمية لوزارة التربية.',
  },
  {
    q: 'هل يعمل التطبيق بدون إنترنت؟',
    a: 'التطبيق عبارة عن منصة سحابية تتطلب اتصالاً بالإنترنت لضمان مزامنة البيانات وتأمينها، مع حفظ مؤقت لبعض المسودات أثناء العمل.',
  },
  {
    q: 'هل بياناتي وتلاميذي آمنة؟',
    a: 'نعم، نحن نستخدم بروتوكولات تشفير متطورة ونقوم بنسخ احتياطي يومي للبيانات لضمان أقصى درجات الحماية.',
  },
  {
    q: 'كيف أقوم بإعداد البرنامج السنوي؟',
    a: 'يمكنك الانتقال إلى قسم البرنامج السنوي واختيار النشاطات من البطاقات التقنية المتاحة ثم ترتيبها حسب المواعيد المناسبة.',
  },
  {
    q: 'هل يمكنني تخصيص البطاقات التقنية؟',
    a: 'نعم، يمكنك تعديل البطاقات التقنية وإضافة الأهداف والوسائل وفترات الإنجاز حسب متطلبات مؤسستك.',
  },
] as const;

export default function GuidePage() {
  const [showContact, setShowContact] = useState(false);

  return (
    <>
      <section className="bg-primary py-16 text-center text-primary-foreground sm:py-20">
        <div className="mx-auto max-w-3xl space-y-4 px-4 sm:px-6">
          <Badge className="bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/20">
            مركز المساعدة
          </Badge>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
            المساعدة على استخدام التطبيق
          </h1>
          <p className="text-sm text-primary-foreground/85 sm:text-base">
            دليل شامل لأهم العمليات والموارد المتاحة لمساعدتك على استخدام المنصة بكفاءة
          </p>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl space-y-20 px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {HELP_TOPICS.map(({ icon: Icon, title, desc }) => (
              <Card key={title} className="flex flex-col gap-3 border-border/80 p-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h2 className="font-display text-lg font-bold text-foreground">{title}</h2>
                <p className="flex-1 text-sm leading-7 text-muted-foreground">{desc}</p>
              </Card>
            ))}
          </div>

          <div className="mx-auto max-w-4xl space-y-6">
            <div className="space-y-2 text-center">
              <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                موارد إضافية
              </Badge>
              <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                التواصل مع الدعم الفني
              </h2>
              <p className="text-sm text-muted-foreground">
                فريقنا متاح دائماً لمساعدتكم في حال واجهتكم أي صعوبة
              </p>
            </div>

            <Card className="border-border/80 p-6 sm:p-8">
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <Headphones aria-hidden="true" className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold text-foreground">
                      الدعم المباشر للمستشارين
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      انقر لإظهار أرقام الهاتف والبريد الإلكتروني للدعم
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowContact((prev) => !prev)}
                  aria-expanded={showContact}
                  className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>{showContact ? 'إخفاء معلومات التواصل' : 'عرض معلومات التواصل'}</span>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                </button>
              </div>

              {showContact ? (
                <div className="mt-6 space-y-3 rounded-xl border border-border bg-muted/40 p-5 text-sm">
                  <div className="flex items-center gap-2.5">
                    <Phone aria-hidden="true" className="size-4 text-primary" />
                    <a href="tel:+213782828484" dir="ltr" className="font-semibold text-primary hover:underline">
                      +213 782 828 484
                    </a>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Mail aria-hidden="true" className="size-4 text-primary" />
                    <a
                      href="mailto:pajiniweb@gmail.com"
                      className="font-semibold text-primary hover:underline"
                    >
                      pajiniweb@gmail.com
                    </a>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    أو من خلال مركز المساعدة من داخل المنصة لطرح تساؤلاتكم مباشرة.
                  </p>
                </div>
              ) : null}
            </Card>
          </div>

          <div className="mx-auto max-w-3xl space-y-6">
            <div className="space-y-2 text-center">
              <Badge variant="secondary" className="text-primary">
                الأسئلة الشائعة
              </Badge>
              <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                أسئلة متكررة
              </h2>
            </div>

            <div className="space-y-4">
              {FAQ_ITEMS.map((faq) => (
                <Card key={faq.q} className="space-y-2 border-border/80 p-5">
                  <h3 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                    <HelpCircle aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    <span>{faq.q}</span>
                  </h3>
                  <p className="ps-6 text-sm leading-7 text-muted-foreground">{faq.a}</p>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
