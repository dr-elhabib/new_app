import { Lock, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

const SECTIONS = [
  {
    icon: ShieldCheck,
    title: '1. ما هي التزاماتنا بحماية المعطيات؟',
    paragraphs: [
      'تلتزم "شركة باجيني ويب"، بصفتها مسؤولة عن المعالجة، بمعالجة وحماية معطياتكم الشخصية التي تم جمعها طبقا لأحكام القانون رقم 18-07 المؤرخ في 10 جوان سنة 2018 والمتعلق بحماية الأشخاص الطبيعيين في مجال حماية المعطيات ذات الطابع الشخصي، المعدل والمتمم بموجب القانون رقم 11-25 المؤرخ في 24 جويلية سنة 2025.',
      'وفي إطار مزاولة أنشطتها، تضطلع "شركة باجيني ويب"، بصفتها مسؤولة عن المعالجة، بجمع معطيات ذات طابع شخصي ومعالجتها تتعلق على وجه الخصوص بالأشخاص الطبيعيين المتعاملين معها من موردين وموردي خدمات والشركاء وزوار موقعها الإلكتروني.',
    ],
  },
  {
    icon: UserCheck,
    title: '2. ما هي المعطيات الشخصية التي يتم جمعها؟',
    paragraphs: ['تُحدد المعطيات ذات الطابع الشخصي التي يتم جمعها حسب الأصناف الآتي ذكرها:'],
    bullets: ['معطيات شخصية', 'معطيات دراسية'],
  },
  {
    icon: RefreshCw,
    title: '3. ما هي مدة حفظ معطياتكم ذات الطابع الشخصي؟',
    paragraphs: [
      'نحتفظ بمعطياتكم ذات الطابع الشخصي لمدة لا تتجاوز الحد اللازم لتحقيق الغايات التي جُمعت من أجلها.',
    ],
  },
  {
    icon: Lock,
    title: '4. كيف تضمن "شركة باجيني ويب" أمن معطياتكم ذات الطابع الشخصي وسريتها؟',
    paragraphs: [
      'تعمل "شركة باجيني ويب" على وضع التدابير التقنية والتنظيمية الملائمة وتحيينها بما يكفل ضمان أمن معطياتكم ذات الطابع الشخصي وسريتها لمنع تحريفها أو إتلافها أو إرسالها إلى أطراف ثالثة غير مرخص لها.',
    ],
  },
  {
    icon: ShieldCheck,
    title: '5. ما هي الجهات التي ترسل إليها المعطيات؟',
    paragraphs: [
      'لا تقوم "شركة باجيني ويب" بمشاركة معطياتكم ذات الطابع الشخصي مع أطراف ثالثة إلا في إطار ما هو ضروري لتوفير خدماتنا لكم. وتُوجه المعطيات ذات الطابع الشخصي المجمعة إلى:',
    ],
    bullets: [
      'مصالح "شركة باجيني ويب" المرخص لها.',
      'مستخدمي "شركة باجيني ويب" المؤهلين الذين قاموا بإمضاء التزام عدم الكشف عن المعلومات.',
      'معالجي "شركة باجيني ويب" من الباطن الذين قاموا بإمضاء اتفاق السّرية حول حماية المعطيات ذات الطابع الشخصي.',
    ],
    afterBullets:
      'لا يمكن لـ "شركة باجيني ويب" أن تنقل معطيات ذات طابع شخصي إلى دولة أجنبية، إلا إذا كانت هذه الدولة تضمن مستوى حماية كافية للحياة الخاصة والحريات والحقوق الأساسية للأشخاص تجاه المعالجات التي تخضع لها تلك المعطيات.',
  },
  {
    icon: UserCheck,
    title: '6. ما هي حقوقكم بشأن معطياتكم الشخصية؟',
    paragraphs: [
      'طبقا لأحكام القانون رقم 18-07 المذكور أعلاه، فإنكم تتمتعون بحق الإعلام وحق الولوج وحق التصحيح وحق الاعتراض:',
    ],
    bullets: [
      'حق الإعلام (المادة 32 من القانون 18-07): طلب معلومات إضافية تتعلق بالمعالجة عبر البريد الإلكتروني.',
      'حق الولوج (المادة 34 من القانون 18-07): طلب نسخة من معطياتكم الشخصية التي يتضمنها الطلب.',
      'حق التصحيح (المادة 35 من القانون 18-07): طلب تعديل أو إكمال المعطيات غير الصحيحة أو غير الكاملة.',
      'حق الاعتراض (المادة 36 من القانون 18-07): الاعتراض لسبب مشروع على معالجة معطياتكم.',
    ],
  },
  {
    icon: Lock,
    title: '7. كيف يمكنكم التواصل معنا؟',
    paragraphs: ['لأي استفسار أو انشغال متعلق بسياسة الخصوصية هذه، يرجى التواصل معنا عبر:'],
    bullets: [
      'عنوان البريد الإلكتروني: pajiniweb@gmail.com',
      'العنوان البريدي: شارع لوي روجي شاطونيف الجزائر',
    ],
  },
] as const;

export default function PrivacyPage() {
  return (
    <>
      <section className="bg-primary py-16 text-center text-primary-foreground sm:py-20">
        <div className="mx-auto max-w-3xl space-y-4 px-4 sm:px-6">
          <Badge className="gap-1.5 bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/20">
            <Lock aria-hidden="true" className="size-3.5" />
            <span>حماية بياناتك</span>
          </Badge>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
            التزامنا بحماية الخصوصية
          </h1>
          <p className="text-sm text-primary-foreground/85 sm:text-base">
            سياسة حماية المعطيات ذات الطابع الشخصي
          </p>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <Card className="space-y-8 border-border/80 p-6 sm:p-10">
            <div className="space-y-3 border-b border-border pb-6 text-sm leading-8 text-muted-foreground sm:text-base">
              <p>
                تهدف سياسة حماية المعطيات ذات الطابع الشخصي هذه إلى تحديد المبادئ والتوجيهات التي
                تعتمدها &quot;شركة باجيني ويب&quot; في مجال معالجة المعطيات ذات الطابع الشخصي.
              </p>
              <p>
                وتهدف أيضا هذه السياسة إلى تحديد شروط معالجة المعطيات ذات الطابع الشخصي وإبراز
                الالتزامات التي تحكم &quot;شركة باجيني ويب&quot; فيما يتعلق باحترام حقوق الأشخاص
                المعنيين (العاملين في قطاع الإرشاد والتوجيه) أثناء معالجة معطياتهم أو نقلها.
              </p>
            </div>

            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              return (
                <article key={sec.title} className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <h2 className="font-display text-lg font-bold text-foreground">{sec.title}</h2>
                  </div>

                  <div className="space-y-3 ps-11 text-sm leading-8 text-muted-foreground">
                    {sec.paragraphs.map((p) => (
                      <p key={p}>{p}</p>
                    ))}
                    {'bullets' in sec && sec.bullets ? (
                      <ul className="list-disc space-y-1.5 ps-5">
                        {sec.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    ) : null}
                    {'afterBullets' in sec && sec.afterBullets ? <p>{sec.afterBullets}</p> : null}
                  </div>
                </article>
              );
            })}

            <div className="border-t border-border pt-6 text-xs text-muted-foreground">
              آخر تحديث: <strong className="text-primary">جانفي 2026</strong>
            </div>
          </Card>
        </div>
      </section>
    </>
  );
}
