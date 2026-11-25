import {
  BarChart3,
  BookOpen,
  Calendar,
  Compass,
  FileSearch,
  FileText,
  FolderOpen,
  GraduationCap,
  IdCard,
  LayoutGrid,
  Lightbulb,
  LineChart,
  ListChecks,
  Monitor,
  PieChart,
  Printer,
  SearchCheck,
  Target,
  TrendingUp,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const FEATURES = [
  {
    icon: FileText,
    title: 'تسجيل البيانات',
    desc: 'استيراد البيانات جماعيًا من ملف الرقمنة. تسجيل بيانات التلاميذ والمعلومات العامة والنتائج الدراسية ومعلومات عن المؤسسة حسب نموذج الأرضية الرقمية لوزارة التربية.',
  },
  {
    icon: ListChecks,
    title: 'تسجيل البطاقات التقنية للنشاطات',
    desc: 'يتضمن التطبيق جميع النشاطات الموكلة وفق النصوص الرسمية لمهام مستشار التوجيه في شكل بطاقات تقنية تتضمن جميع الإعدادات الإجرائية مع إمكانية التعديل عليها.',
  },
  {
    icon: Calendar,
    title: 'إعداد البرنامج السنوي',
    desc: 'يقوم المستشار بإعداد البرنامج السنوي للنشاطات بحيث يختار من البطاقات التقنية ما ينبغي إنجازه خلال السنة الدراسية لتصبح قابلة للتنفيذ آليًا.',
  },
  {
    icon: Monitor,
    title: 'التوثيق المكتبي وطباعة لوحة القيادة',
    desc: 'يتم في هذا النشاط توليد وإنتاج جميع الوثائق التي تخص لوحة القيادة والتي يستخدمها المستشار في تدخلاته الإرشادية والإدارية والتربوية المختلفة.',
  },
  {
    icon: Users,
    title: 'إجراء مقابلات إرشادية',
    desc: 'إدارة وتوثيق المقابلات الفردية والجماعية مع التلاميذ. يتضمن تشخيص الحالة، المستهدف بالتشخيص، العلاج والتدخل المناسب مع التوجيهات الإرشادية والحلول المقترحة.',
  },
  {
    icon: FileSearch,
    title: 'استكشاف حالات للمتابعة الإرشادية',
    desc: 'يظهر هذا النشاط جميع الحالات التي تستدعي التدخل من طرف المستشار سواء كانت في شكل مجموعات إرشادية أو حالات فردية للتكفل النفسي بالتلاميذ.',
  },
  {
    icon: SearchCheck,
    title: 'استبيان الميول',
    desc: 'توزيع واسترجاع وتفريغ وتحليل استبيان الميول آليًا دون أي تدخل. استكشاف وتصنيف الحاجات الإرشادية مع تشكيل مجموعات لنفس الصعوبات.',
  },
  {
    icon: LayoutGrid,
    title: 'المشاركة في مجالس الأقسام',
    desc: 'عند تشغيل زر المشاركة في مجالس الأقسام يعرض البرنامج مباشرة الصفحة الخاصة بالقسم المتضمنة في بطاقات المتابعة للتطرق لكل تلميذ على حدة.',
  },
  {
    icon: LineChart,
    title: 'متابعة التلاميذ الذين انخفضت نتائجهم',
    desc: 'يقوم البرنامج باستخراج التلاميذ الذين انخفضت نتائجهم بناءً على نتائج الماضي الدراسي أو الفصول وترتيبها وتصنيفها في مجموعات إرشادية جاهزة للتدخل.',
  },
  {
    icon: TrendingUp,
    title: 'دراسة وتحليل التوجيه التدريجي',
    desc: 'يعرض التطبيق الاقتراحات المناسبة لكل التلاميذ بناءً على نتائج الفصول مع استخراج فئات التلاميذ الذين لا تتناسب نتائجهم مع رغباتهم في مجموعات إرشادية.',
  },
  {
    icon: Target,
    title: 'دراسة وتحليل نتائج التوجيه المسبق',
    desc: 'يعرض التطبيق الاقتراحات المناسبة لكل التلاميذ بناءً على النتائج الفصلية مع استخراج الفئات المعنية وتشكيلها في مجموعات جاهزة للتدخل.',
  },
  {
    icon: BarChart3,
    title: 'التوجيه التدريجي',
    desc: 'على ضوء نتائج الفصل الأول والثاني، يقدم البرنامج اقتراحات مبنية على النتائج توضح ملامح التوجيه إلى الشعب المفتوحة ويقترح الأفواج البيداغوجية حسب التخصصات.',
  },
  {
    icon: UserPlus,
    title: 'المشاركة في التنظيم التربوي للمؤسسة',
    desc: 'يقدم التطبيق واجهة جاهزة تعمل على جلب نتائج الفصول ومقارنتها بالأفواج المفتوحة مما يوضح تعداد التلاميذ في كل فوج والاقتراحات المناسبة للأفواج التربوية.',
  },
  {
    icon: PieChart,
    title: 'إجراء تحليل واستثمار نتائج الماضي الدراسي',
    desc: 'في بداية السنة الدراسية يعمل التطبيق على دراسة نتائج التلاميذ الماضية لاستخراج مواطن القوة والضعف وعرضها على بطاقات المتابعة مع محضر إجمالي قابل للطباعة.',
  },
  {
    icon: Compass,
    title: 'تحليل النتائج الفصلية',
    desc: 'يربط البرنامج النتائج الأكاديمية ببيانات الجلسات الإرشادية والاختبارات النفسية لاكتشاف العوائق غير الأكاديمية واستخراج مواطن القوة والضعف.',
  },
  {
    icon: Video,
    title: 'تقديم حصص إعلامية لفائدة التلاميذ',
    desc: 'يعمل التطبيق على عرض الحصة المناسبة لكل فترة زمنية مرفقة بالمذكرة التربوية لكي يقوم المستشار بإجرائها وعرضها على التلاميذ لجميع المستويات المعنية.',
  },
  {
    icon: BookOpen,
    title: 'توفير وتوليد بطاقات مراجعة',
    desc: 'يقوم التطبيق بالبحث بالتوقيت المناسب لكل تلميذ لتخصيص فترات المراجعة المنزلية مع إصدار بطاقة متابعة قابلة للطباعة حسب خصوصيات كل تلميذ.',
  },
  {
    icon: Lightbulb,
    title: 'الاقتراحات المناسبة للتوجيه الجامعي',
    desc: 'يوفر البرنامج اقتراحات مناسبة لكل تلميذ بناءً على نتائج الفصول والرغبات في التوجيه التدريجي مع عرض رؤية لمستقبلهم من خلال التوجيهات الجامعية المناسبة.',
  },
  {
    icon: GraduationCap,
    title: 'المشاركة في مجالس القبول والتوجيه',
    desc: 'عند تشغيل هذا الزر يتم عرض الاقتراحات المناسبة لكل تلميذ بصفة آلية لكي يقوم مستشار التوجيه بعرضها على المجلس دون البحث فيها.',
  },
  {
    icon: IdCard,
    title: 'تنشيط المكاتب المشتركة',
    desc: 'يقوم التطبيق بالبحث عن التلاميذ الذين لم يوفقوا في النجاح وسنهم لا يصلح للإعادة بتصنيفهم وعرضهم على صفحات المتابعة لإدماجهم في التكوين المهني.',
  },
  {
    icon: FolderOpen,
    title: 'المشاركة في الاجتماعات والمجالس المختلفة',
    desc: 'تمكن بطاقات المتابعة مستشار التوجيه من توفير المعلومات اللازمة التي تخص كل تلميذ وقسم وشعبة ومادة ومستوى ومؤسسة لتكون جاهزة في جميع تدخلاته.',
  },
  {
    icon: Printer,
    title: 'طباعة آلية لجميع وثائق العمل',
    desc: 'طباعة آلية لجميع وثائق عمل المستشار بما فيها التقارير اليومية والشهرية والسنوية وسجلات المقابلات والمتابعة والنشاطات اليومية.',
  },
] as const;

export default function FeaturesPage() {
  return (
    <>
      <section className="bg-primary py-16 text-center text-primary-foreground sm:py-20">
        <div className="mx-auto max-w-3xl space-y-4 px-4 sm:px-6">
          <Badge className="bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/20">
            +22 ميزة متكاملة
          </Badge>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">ميزات التطبيق</h1>
          <p className="text-sm text-primary-foreground/85 sm:text-base">
            نظام متكامل مصمم خصيصاً لتلبية احتياجات مستشار التوجيه المدرسي في العصر الرقمي
          </p>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }, idx) => (
              <Card
                key={title}
                className="relative flex flex-col items-start gap-3.5 border-border/80 p-6 transition-shadow hover:shadow-md"
              >
                <span className="absolute end-5 top-4 font-display text-2xl font-black text-muted-foreground/20">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h2 className="font-display text-lg font-bold text-foreground">{title}</h2>
                <p className="text-sm leading-7 text-muted-foreground">{desc}</p>
              </Card>
            ))}
          </div>

          <div className="mt-14 text-center">
            <Button asChild size="lg" className="font-semibold">
              <Link href="/signup">ابدأ استخدام المنصة الآن</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
