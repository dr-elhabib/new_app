import { Check, Crown, Rocket, Settings, Star } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const ADMIN_FEATURES = [
  'قبول المشتركين',
  'إمكانية مراسلة جميع المستشارين في نفس الوقت على التطبيق',
  'إمكانية تخصيص دليل المستشار في كل صعوبة أو مشكل تربوي',
  'إمكانية تخصيص إعدادات تحليل الامتحانات الرسمية',
  'إمكانية تخصيص وثائق وسندات دعم التلميذ حسب كل صعوبة',
  'إمكانية تخصيص الإجراءات والتوجيهات الإرشادية المقدمة للتلميذ',
  'إمكانية تخصيص إعدادات التوجيه المسبق',
  'إمكانية تخصيص إعدادات التوجيه التدريجي',
  'إمكانية تخصيص إعدادات الماضي الدراسي',
  'إمكانية تخصيص إعدادات تحليل النتائج الفصلية',
] as const;

const BASIC_FEATURES = [
  'إعداد البرمجة الأسبوعية',
  'إجراء وتسجيل حالات المتابعة',
  'طباعة آلية لسجلات المستشار',
  'تسجيل وإجراء وحفظ وطباعة مقابلات إرشادية',
  'تقديم اقتراحات وحلول إرشادية لكل مقابلة',
  'طباعة وتصدير وثائق القيادة للمستشار',
  'طباعة آلية لسجل الملفات',
  'طباعة آلية لسجل المقابلات',
  'إعداد وطباعة البرنامج السنوي',
  'إعداد وطباعة البطاقات التقنية',
] as const;

const SCRIPTOCHED_FEATURES = [
  'تسجيل واستيراد البيانات',
  'تسجيل البطاقات التقنية للنشاطات',
  'إعداد البرنامج السنوي',
  'دراسة وتحليل التوجيه التدريجي',
  'التوثيق المكتبي وطباعة لوحة القيادة',
  'إجراء تحليل واستثمار نتائج الماضي الدراسي',
  'تحليل النتائج الفصلية',
  'توفير وتوليد بطاقات مراجعة حسب خصوصيات كل تلميذ',
  'تنشيط المكاتب المشتركة على مستوى المؤسسات التربوية',
  'المشاركة في مجالس القبول والتوجيه',
  'تقديم حصص إعلامية جاهزة لفائدة التلاميذ',
  'المشاركة في الاجتماعات والمجالس المختلفة',
  'طباعة آلية لجميع وثائق عمل المستشار',
  'إجراء وتسجيل مقابلات إرشادية',
  'طباعة وتصدير للبيانات',
  'مقاطعة المعطيات المختلفة من خلال النتائج مع البيانات المدرسية',
] as const;

export default function SubscriptionPage() {
  return (
    <section className="py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-14 max-w-2xl space-y-3 text-center">
          <Badge variant="secondary" className="text-primary">
            الأسعار والباقات
          </Badge>
          <h1 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
            باقة الاشتراكات
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            اختر الباقة المناسبة للبدء في تحويل نشاطك الإرشادي إلى منصة رقمية متطورة
          </p>
        </div>

        <div className="grid items-stretch gap-6 lg:grid-cols-3">
          {/* 1. BASIC - PLAN */}
          <Card className="flex h-full flex-col border-border/80 p-6 sm:p-8">
            <span className="mb-4 flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Crown aria-hidden="true" className="size-6" />
            </span>
            <h2 className="font-display text-xl font-bold text-foreground">BASIC - PLAN</h2>
            <p className="mt-1 text-sm text-muted-foreground">النسخة المجانية للمستشار</p>
            <p className="mt-5 font-display text-3xl font-extrabold text-foreground">
              00.00 <span className="text-sm font-normal text-muted-foreground">دج / 12 شهر</span>
            </p>
            <ul className="my-6 flex-1 space-y-2.5 border-t border-border pt-6 text-sm text-foreground/85">
              {BASIC_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Button asChild size="lg" variant="outline" className="w-full font-semibold">
              <Link href="/signup">ابدأ مجاناً</Link>
            </Button>
          </Card>

          {/* 2. SCRIPTOCHED (Center Highlighted) */}
          <Card className="relative flex h-full flex-col border-2 border-primary p-6 shadow-md sm:p-8">
            <Badge className="mb-3 w-fit gap-1 bg-primary text-primary-foreground">
              <Crown aria-hidden="true" className="size-3.5" />
              <span>الأكثر شعبية</span>
            </Badge>
            <span className="mb-4 flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Rocket aria-hidden="true" className="size-6" />
            </span>
            <h2 className="font-display text-xl font-bold text-foreground">SCRIPTOCHED</h2>
            <p className="mt-1 text-sm text-muted-foreground">النسخة الكاملة للمستشار</p>
            <p className="mt-5 font-display text-3xl font-extrabold text-primary">
              800.00 <span className="text-sm font-normal text-muted-foreground">دج / 12 شهر</span>
            </p>
            <ul className="my-6 flex-1 space-y-2.5 border-t border-border pt-6 text-sm text-foreground/85">
              {SCRIPTOCHED_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Button asChild size="lg" className="w-full font-semibold">
              <Link href="/signup">اشترك الآن</Link>
            </Button>
          </Card>

          {/* 3. باقة الإدارة */}
          <Card className="flex h-full flex-col border-border/80 p-6 sm:p-8">
            <span className="mb-4 flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
              <Settings aria-hidden="true" className="size-6" />
            </span>
            <h2 className="font-display text-xl font-bold text-foreground">باقة الإدارة</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              تخصيص القيادة الرقمية لصالح المسؤولين
            </p>
            <p className="mt-5 font-display text-3xl font-extrabold text-foreground">
              مخصص <span className="text-sm font-normal text-muted-foreground">الاتصال بالإدارة</span>
            </p>
            <ul className="my-6 flex-1 space-y-2.5 border-t border-border pt-6 text-sm text-foreground/85">
              {ADMIN_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" size="lg" className="w-full font-semibold">
              <Link href="/guide">تواصل معنا</Link>
            </Button>
          </Card>
        </div>

        <div className="mt-16 rounded-3xl bg-primary p-8 text-center text-primary-foreground sm:p-12">
          <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-primary-foreground/15">
            <Star aria-hidden="true" className="size-7" />
          </span>
          <h2 className="font-display text-2xl font-extrabold sm:text-3xl">تحتاج حلاً مخصصاً؟</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-primary-foreground/85 sm:text-base">
            نقدم حلولاً مخصصة للمؤسسات التربوية والمديريات. تواصل معنا لمناقشة احتياجاتك الخاصة
            وسنعمل على تصميم حل يناسبك تماماً.
          </p>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="mt-6 font-semibold text-primary"
          >
            <Link href="/guide">تواصل مع فريقنا</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
