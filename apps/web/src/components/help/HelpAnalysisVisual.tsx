'use client';

import { ArrowLeft, BarChart3, GitBranch, Lightbulb } from 'lucide-react';
import { cn } from '@/lib/utils';

interface WorkflowStep {
  title: string;
  sub: string;
  tone?: 'slate' | 'sky' | 'emerald' | 'amber' | 'violet';
}

interface VisualFigureBar {
  label: string;
  valueText: string;
  pct: number;
  color: string;
}

interface AnalysisGuideConfig {
  workflowTitle: string;
  steps: WorkflowStep[];
  figureTitle: string;
  figureSubtitle: string;
  bars?: VisualFigureBar[];
  exampleNote: string;
}

const TONE_CLASS: Record<NonNullable<WorkflowStep['tone']>, string> = {
  slate: 'border-slate-200 bg-slate-50 text-slate-800',
  sky: 'border-sky-200 bg-sky-50 text-sky-900',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  amber: 'border-amber-200 bg-amber-50 text-amber-900',
  violet: 'border-violet-200 bg-violet-50 text-violet-900',
};

const GUIDES: Record<string, AnalysisGuideConfig> = {
  'analyses.centre': {
    workflowTitle: 'مخطط المسار السنوي للتحليلات والتوجيه',
    steps: [
      { title: '1. الماضي الدراسي', sub: 'تشخيص مبكر (بداية السنة)', tone: 'violet' },
      { title: '2. تحليل الفصل', sub: 'ف1 ← ف2 ← ف3 ← السنوي', tone: 'sky' },
      { title: '3. رغبات التلاميذ', sub: 'حجز أو استيراد Excel', tone: 'amber' },
      { title: '4. التوجيه التدريجي', sub: 'متابعة التطور والمقابلات', tone: 'emerald' },
      { title: '5. التوجيه المسبق', sub: 'توزيع المقاعد والمحضر', tone: 'slate' },
    ],
    figureTitle: 'مسار موحّد داخل كل تحليل',
    figureSubtitle: 'نفس البنية البصرية والأزرار في جميع الصفحات',
    bars: [
      { label: '1. التحقق من جاهزية البيانات', valueText: 'عوائق / تنبيهات', pct: 25, color: 'bg-amber-500' },
      { label: '2. تنفيذ التحليل وعرض الرسوم', valueText: 'مؤشرات + تبويبات', pct: 55, color: 'bg-sky-500' },
      { label: '3. حفظ / اعتماد النتيجة', valueText: 'تثبيت النسخة الرسمية', pct: 80, color: 'bg-[#1E293B]' },
      { label: '4. طباعة التقرير الرسمي', valueText: 'متاح بعد الاعتماد فقط', pct: 100, color: 'bg-emerald-500' },
    ],
    exampleNote: 'لا يظهر زر الطباعة في أي تحليل إلا بعد تأكيد/حفظ النتيجة لضمان مطابقة التقرير الرسمي.',
  },
  'analyses.past-schooling': {
    workflowTitle: 'مخطط سير عمل الماضي الدراسي',
    steps: [
      { title: 'استيراد نقاط السنة الماضية', sub: 'من قائمة البيانات', tone: 'slate' },
      { title: 'جاهزية البيانات', sub: 'تأكد من اكتمال النقاط', tone: 'amber' },
      { title: 'تنفيذ التحليل', sub: 'الرسوم + قائمة المعنيين', tone: 'sky' },
      { title: 'حفظ النتيجة', sub: 'أفواج / مقابلات + طباعة', tone: 'emerald' },
    ],
    figureTitle: 'مثال رقمي: مطابقة شرط تشخيص',
    figureSubtitle: 'تلميذ في 4AM معدله السنوي الماضي 9.20 في الرياضيات',
    bars: [
      { label: 'الحد الأدنى للمعدل المطلوب', valueText: '10.00', pct: 50, color: 'bg-[#1E293B]' },
      { label: 'نقطة التلميذ المسجلة', valueText: '9.20 (يُشخَّص)', pct: 46, color: 'bg-rose-500' },
    ],
    exampleNote: 'التلميذ الذي لا يملك نقاطًا للسنة الماضية يظهر ضمن «بلا نتائج السنة الماضية» ولا يُحسب صفرًا.',
  },
  'analyses.term-analysis': {
    workflowTitle: 'مخطط سير عمل تحليل نتائج الفصل',
    steps: [
      { title: 'اختيار الفصل والمستوى', sub: 'ف1 / ف2 / ف3 / السنوي', tone: 'slate' },
      { title: 'تنفيذ التحليل', sub: '8 مؤشرات + رسوم التوزيع', tone: 'sky' },
      { title: 'التشخيصات والتطور', sub: 'أسباب التراجع والتعثر', tone: 'violet' },
      { title: 'حفظ النتيجة', sub: 'تفعيل المقابلات والطباعة', tone: 'emerald' },
    ],
    figureTitle: 'مثال توضيحي: فئات المعدل ونسبة النجاح',
    figureSubtitle: 'مؤسسة بها 200 تلميذ، حُسبت معدلات 180 منهم، ونجح 108 (≥ 10.00)',
    bars: [
      { label: 'تغطية الحساب الحالي (180 ÷ 200)', valueText: '90%', pct: 90, color: 'bg-amber-500' },
      { label: 'نسبة النجاح (108 ÷ 180)', valueText: '60%', pct: 60, color: 'bg-emerald-500' },
      { label: 'دون المعدل < 10.00 (72 ÷ 180)', valueText: '40%', pct: 40, color: 'bg-rose-500' },
    ],
    exampleNote: 'النقر على أي قسم في جدول «الأقسام والشعب» ينقلك مباشرة إلى قائمة تلاميذه.',
  },
  'orientation.desires': {
    workflowTitle: 'مخطط إدارة رغبات التلاميذ',
    steps: [
      { title: 'اختيار القسم', sub: '4AM أو 1AS', tone: 'slate' },
      { title: 'ترتيب الرغبات', sub: '1، 2، 3... بدون تكرار', tone: 'sky' },
      { title: 'حفظ التعديلات', sub: 'يُسجَّل في سجل التغييرات', tone: 'amber' },
      { title: 'التوجيه التدريجي والمسبق', sub: 'تُقرأ الرغبات تلقائيًا', tone: 'emerald' },
    ],
    figureTitle: 'مثال ترتيب الرغبات',
    figureSubtitle: 'لا يمكن تكرار نفس الشعبة في ترتيبين مختلفين',
    bars: [
      { label: 'الرغبة 1: علوم وتكنولوجيا', valueText: 'أولوية أولى', pct: 100, color: 'bg-emerald-500' },
      { label: 'الرغبة 2: آداب', valueText: 'بديل ثانٍ', pct: 65, color: 'bg-sky-500' },
      { label: 'الرغبة 3: التكوين المهني', valueText: 'مسار مهني', pct: 35, color: 'bg-amber-500' },
    ],
    exampleNote: 'أي تعديل على الرغبات بعد الإدخال الأول يُحفظ بتاريخه ليظهر في الخط الزمني داخل التوجيه التدريجي.',
  },
  'orientation.desires.entry': {
    workflowTitle: 'مخطط إدخال الرغبات',
    steps: [
      { title: 'اختيار القسم', sub: 'عرض كل تلاميذ القسم', tone: 'slate' },
      { title: 'إدخال يدوي أو Excel', sub: 'تنزيل النموذج ثم الاستيراد', tone: 'sky' },
      { title: 'حفظ', sub: 'تحديث شارة الاكتمال', tone: 'emerald' },
    ],
    figureTitle: 'حالة الاكتمال',
    figureSubtitle: 'التأكد من تغطية كل التلاميذ قبل تشغيل التوجيه',
    exampleNote: 'الترتيب متصل من 1 دون فراغات؛ التلميذ بدون رغبات يظهر بحالة «بدون رغبات».',
  },
  'orientation.pre': {
    workflowTitle: 'مخطط سير عمل التوجيه المسبق',
    steps: [
      { title: 'اختيار المحطة والمرشحات', sub: 'الفصل الأول / الثاني', tone: 'slate' },
      { title: 'ضبط الإعدادات والمقاعد', sub: 'المعدل، السن، الأفواج', tone: 'amber' },
      { title: 'تنفيذ التحليل', sub: 'الاقتراح + التوزيع على المقاعد', tone: 'sky' },
      { title: 'تعديل يدوي + اعتماد النتيجة', sub: 'تجميد السجل وطباعة التقرير', tone: 'emerald' },
    ],
    figureTitle: 'مثال رقمي: كيف يُحسب الاقتراح والتوزيع؟',
    figureSubtitle: 'تلميذ معدله 13.20، ملمح علوم 12.80 (العتبة 12.00)، ملمح آداب 13.50',
    bars: [
      { label: 'عتبة القبول في الشعبة', valueText: '12.00', pct: 60, color: 'bg-[#1E293B]' },
      { label: 'ملمح الرغبة 1 (علوم)', valueText: '12.80 (مستوفٍ ✓)', pct: 64, color: 'bg-emerald-500' },
      { label: 'توفّر المقاعد (مثلاً 65/70)', valueText: 'موجّه إلى الرغبة 1', pct: 93, color: 'bg-sky-500' },
    ],
    exampleNote: 'إذا امتلأت مقاعد الرغبة 1 ينتقل التلميذ للرغبة الموالية المستوفاة أو «في الانتظار» مع إمكانية التعديل اليدوي.',
  },
  'orientation.progressive': {
    workflowTitle: 'مخطط سير عمل التوجيه التدريجي (مستقل عن المسبق)',
    steps: [
      { title: 'قراءة النقاط والرغبات والملامح', sub: 'مباشرة دون انتظار المسبق', tone: 'slate' },
      { title: 'تنفيذ التحليل', sub: 'ف1 أو مقارنة ف1 ← ف2', tone: 'sky' },
      { title: 'قائمة التدخل ومسار التلميذ', sub: 'مقابلة / متابعة / فوج', tone: 'violet' },
      { title: 'اعتماد النتيجة', sub: 'بطاقات المسار + التقرير الرسمي', tone: 'emerald' },
    ],
    figureTitle: 'مثال رقمي: رصد تراجع الملمح بين ف1 وف2',
    figureSubtitle: 'تلميذ في 4AM رغبته الأولى علوم وتكنولوجيا (العتبة 12.00)',
    bars: [
      { label: 'ملمح الرغبة 1 في الفصل الأول', valueText: '12.50 (مستوفٍ)', pct: 62.5, color: 'bg-emerald-500' },
      { label: 'ملمح الرغبة 1 في الفصل الثاني', valueText: '10.50 (فارق -2.00)', pct: 52.5, color: 'bg-rose-500' },
    ],
    exampleNote: 'بعد إنشاء «مقابلة» أو «متابعة» يتبدّل الزر تلقائيًا إلى «عرض المقابلة» أو «عرض المتابعة» لمتابعة التنفيذ.',
  },
};

export function HelpAnalysisVisual({ screenKey }: { screenKey: string | null }) {
  if (!screenKey) return null;
  const guide = GUIDES[screenKey];
  if (!guide) return null;

  return (
    <div className="space-y-4 pb-2">
      {/* Workflow Diagram */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
          <GitBranch className="size-3.5 text-sky-600" aria-hidden="true" />
          <span>{guide.workflowTitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {guide.steps.map((step, idx) => (
            <div key={step.title} className="flex items-center gap-1.5">
              <div
                className={cn(
                  'rounded-lg border px-2.5 py-1.5 text-[11px] leading-tight',
                  TONE_CLASS[step.tone ?? 'slate'],
                )}
              >
                <div className="font-bold">{step.title}</div>
                <div className="opacity-80 text-[10px] mt-0.5">{step.sub}</div>
              </div>
              {idx < guide.steps.length - 1 && (
                <ArrowLeft className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Visual Figures / Example */}
      <section className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-2xs">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <BarChart3 className="size-3.5 text-emerald-600" aria-hidden="true" />
            <span>{guide.figureTitle}</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">{guide.figureSubtitle}</p>
        </div>

        {guide.bars && guide.bars.length > 0 && (
          <div className="space-y-2 pt-1">
            {guide.bars.map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-700">{bar.label}</span>
                  <span className="font-bold text-slate-800 tabular-nums">{bar.valueText}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn('h-full rounded-full', bar.color)}
                    style={{ width: `${Math.min(100, Math.max(0, bar.pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-start gap-2 rounded-lg border border-amber-200/80 bg-amber-50/70 p-2.5 text-[11px] text-amber-900">
          <Lightbulb className="size-3.5 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
          <span>{guide.exampleNote}</span>
        </div>
      </section>
    </div>
  );
}
