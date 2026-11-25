import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FileText,
  FolderOpen,
  MessageSquareHeart,
  Printer,
  Sparkles,
  Video,
} from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const MAIN_FEATURES = [
  {
    icon: Printer,
    title: 'طباعة آلية لجميع التقارير والوثائق',
    desc: 'أكثر من 20 وثيقة ومحضر إجمالي يتم إصدارهم آليًا، مع إنشاء وتوليد آلي للسجلات والوثائق الدائمة والدورية.',
  },
  {
    icon: FileText,
    title: 'طباعة آلية لجميع السجلات',
    desc: 'سجل المتابعة، سجل المقابلات، وسجل النشاطات اليومية. يعمل البرنامج على طباعتها بالبيانات المنجزة دون أي تدخل من المستشار.',
  },
  {
    icon: Video,
    title: 'حصص إعلامية جاهزة',
    desc: 'عروض جاهزة مع مذكراتها تكون صالحة للتقديم عن طريق الجهاز العاكس حسب كل مستوى ومرحلة.',
  },
  {
    icon: Calendar,
    title: 'يرفع النشاطات الواجب تنفيذها مع كل أسبوع',
    desc: 'مع مطلع كل أسبوع يرفع البرنامج جميع النشاطات المبرمج إنجازها في هذا الأسبوع لتفادي أي تأخر.',
  },
  {
    icon: FolderOpen,
    title: 'تسجيل آلي لمخرجات تنفيذ النشاطات',
    desc: 'صفحات مخصصة حسب مجال العمل عن طريق إنشاء ملف خاص بالتلميذ، القسم، المادة، المستوى، التخصص، والمؤسسة.',
  },
  {
    icon: MessageSquareHeart,
    title: 'يقدم الحلول الإرشادية لإجراء المقابلات',
    desc: 'يقترح عليك الحلول والتدخلات العلاجية اللازمة والاقتراحات التربوية المختلفة لجميع المتعاملين التربويين.',
  },
] as const;

const BENEFITS = [
  { title: 'كشف مبكر', desc: 'حماية وتدخل في الوقت المناسب وكشف الحالات مبكرًا قبل تفاقمها' },
  {
    title: 'توفير الوقت والجهد',
    desc: 'تسهيل التقويم النفسي والتربوي للتلاميذ مع إحالة سريعة وآلية للجلسات الإرشادية',
  },
  {
    title: 'التنبؤ',
    desc: 'يُنتج النظام تقارير تنبؤية تُحذّر من الحالات أو الظواهر التي قد تتسبب في التأخر الدراسي',
  },
  {
    title: 'التدخلات الجاهزة',
    desc: 'يُنتج النظام خطط تدخل مزودة بنصائح وإرشادات تربوية ونفسية مناسبة',
  },
  { title: 'التوجيه المناسب', desc: 'دعم نفسي فوري وتوجيه دقيق مع اقتراحات مناسبة وذكية لكل تلميذ' },
  { title: 'طباعة وتصدير', desc: 'يُنتج النظام جميع التقارير وسجلات العمل آليًا دون تدخل من المستشار' },
  {
    title: 'تسهيل المتابعة',
    desc: 'تسهيل متابعة الحالات النفسية والتربوية للتلاميذ مع جلسة إرشادية جاهزة',
  },
  {
    title: 'اتخاذ قرارات مناسبة',
    desc: 'يُنتج النظام تقارير تنبؤية وإحصائيات دقيقة تساعد على اتخاذ القرار المناسب',
  },
  {
    title: 'ملفات المتابعة',
    desc: 'بيانات مخصصة حسب مجال العمل بإنشاء ملف خاص بالتلميذ، القسم، المادة، والمستوى',
  },
  {
    title: 'الرفع من المردود',
    desc: 'تحسين الأداء والشفافية والمساهمة في الرفع من المردود وبالتالي ترتيب أحسن',
  },
  { title: 'الجودة في الإرشاد', desc: 'تحسين جودة الخدمات النفسية والتربوية داخل المؤسسات' },
  {
    title: 'تخصيص القيادة',
    desc: 'إمكانية تخصيص القيادة الإدارية للمستخدمين رقميًا مما يتيح لهم إنجازات مخصصة',
  },
  {
    title: 'خطط تدخل جاهزة',
    desc: 'يُصمّم النظام خطط التدخل مزودة بنصائح وإرشادات تربوية ونفسية مناسبة',
  },
  {
    title: 'استيراد النتائج',
    desc: 'استيراد جماعي للنتائج إلى التطبيق مباشرة حسب نموذج الأرضية الرقمية لوزارة التربية',
  },
  {
    title: 'برمجة آلية للمقابلات',
    desc: 'إحالة سريعة وآلية إلى جلسات إرشادية مبرمجة مع تفعيل سريع للتدخلات الميدانية',
  },
  { title: 'رقمنة كاملة', desc: 'رقمنة شاملة للمنظومة التوجيهية في الجزائر والوطن' },
] as const;

export default function LandingPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-b from-secondary/70 via-background to-background py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="space-y-6 text-start">
            <Badge className="gap-1.5 bg-primary/10 px-3 py-1 text-primary hover:bg-primary/15">
              <CheckCircle2 aria-hidden="true" className="size-3.5" />
              <span>منصة رقمية متكاملة</span>
            </Badge>

            <h1 className="font-display text-3xl font-extrabold leading-tight text-foreground sm:text-5xl">
              <span translate="no">أوريٌاشاد</span>{' '}
              <span className="text-primary">منصة رقمية</span> للإرشاد التربوي
            </h1>

            <p className="max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
              أوريٌاشاد هو الحل المتكامل لمستشاري التوجيه المدرسي، يعنى برقمنة نشاطات مستشار
              التوجيه المدرسي والمهني في الجزائر. غايته المعالجة الآنية والآلية للعمليات الإرشادية
              والتربوية بأقل تدخل ممكن من المستخدم.
            </p>

            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="gap-2 font-semibold">
                <Link href="/signup">
                  <span>ابدأ الآن</span>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/features">اكتشف الميزات</Link>
              </Button>
            </div>

            <div className="flex flex-wrap gap-8 border-t border-border pt-6">
              <div>
                <p className="font-display text-2xl font-extrabold text-primary">+20</p>
                <p className="text-xs text-muted-foreground">وثيقة آلية</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-primary">+23</p>
                <p className="text-xs text-muted-foreground">ميزة متكاملة</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-primary">24/7</p>
                <p className="text-xs text-muted-foreground">متاح دائماً</p>
              </div>
            </div>
          </div>

          <div className="flex justify-center">
            <div className="relative flex size-72 items-center justify-center rounded-3xl bg-card p-10 shadow-lg ring-1 ring-border/70 sm:size-96">
              <img
                src="/images/logo.png"
                alt="شعار أوريٌاشاد"
                width={320}
                height={320}
                className="h-auto w-full max-w-[260px] object-contain"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl space-y-3 text-center">
            <Badge variant="secondary" className="text-primary">
              المميزات الرئيسية
            </Badge>
            <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              صفر ورقة لنشاطات التوجيه والإرشاد
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              فقط الممارسة الميدانية واترك الباقي على أوريٌاشاد
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {MAIN_FEATURES.map(({ icon: Icon, title, desc }) => (
              <Card
                key={title}
                className="flex flex-col items-start gap-4 border-border/80 p-6 transition-shadow hover:shadow-md"
              >
                <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                  <Icon aria-hidden="true" className="size-6" />
                </span>
                <h3 className="font-display text-lg font-bold text-foreground">{title}</h3>
                <p className="text-sm leading-7 text-muted-foreground">{desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 overflow-hidden rounded-3xl bg-primary p-8 text-primary-foreground shadow-lg sm:p-12 lg:grid-cols-2">
            <div className="space-y-5">
              <Badge className="gap-1.5 bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/20">
                <Sparkles aria-hidden="true" className="size-3.5" />
                <span>آفاق 2026</span>
              </Badge>
              <h2 className="font-display text-2xl font-extrabold leading-snug sm:text-4xl">
                إدراج الذكاء الاصطناعي في تنفيذ النشاطات
              </h2>
              <p className="text-sm leading-8 text-primary-foreground/85 sm:text-base">
                نحن نقود المستقبل من خلال دمج تقنيات الذكاء الاصطناعي في منظومة التوجيه المدرسي،
                لتوفير تحليلات تنبؤية وتوصيات دقيقة تخدم المسار الدراسي للتلاميذ.
              </p>
              <Button
                asChild
                variant="secondary"
                size="lg"
                className="gap-2 font-semibold text-primary"
              >
                <Link href="/features">
                  <span>اكتشف رؤيتنا</span>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                </Link>
              </Button>
            </div>

            <div className="overflow-hidden rounded-2xl ring-1 ring-primary-foreground/20">
              <img
                src="/images/homepage/AI-Education.jpg"
                alt="الذكاء الاصطناعي في التعليم"
                width={640}
                height={400}
                className="h-auto w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="bg-secondary/40 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl space-y-3 text-center">
            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">الفوائد</Badge>
            <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              تطبيق يساعد المستشار على أداء مهامه باحترافية وإتقان
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              تحسين النتائج الدراسية لا يأتي إلا عبر معالجة العوائق النفسية للتعلم
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map((item) => (
              <Card key={item.title} className="border-border/80 bg-card p-5">
                <div className="mb-2 flex items-center gap-2 font-display text-base font-bold text-foreground">
                  <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  <h3>{item.title}</h3>
                </div>
                <p className="text-xs leading-6 text-muted-foreground sm:text-sm">{item.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-primary py-16 text-center text-primary-foreground sm:py-20">
        <div className="mx-auto max-w-3xl space-y-5 px-4 sm:px-6">
          <h2 className="font-display text-2xl font-extrabold sm:text-4xl">جاهز للتحول الرقمي؟</h2>
          <p className="text-sm text-primary-foreground/85 sm:text-base">
            انضم إلى مئات المستشارين الذين اختاروا أوريٌاشاد لإدارة نشاطاتهم بكفاءة
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button
              asChild
              size="lg"
              variant="secondary"
              className="px-8 font-bold text-primary"
            >
              <Link href="/signup">اشترك الآن</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link href="/login">تسجيل الدخول</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
