'use client';

import {
  FileText,
  Globe,
  ExternalLink,
  GraduationCap,
  AlertCircle,
  ClipboardList,
  Compass,
  Check,
  CheckCircle2,
  Clock,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { InterviewView } from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';

export interface PreviewResourceItem {
  id: number;
  nameAr: string;
  url?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  category?: 'student' | 'counselor' | 'procedure' | 'direction';
  index?: number;
}

interface ResourcePreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resource: PreviewResourceItem | null;
  interview: InterviewView;
}

const isPdfResource = (fileType?: string | null, url?: string | null) => {
  if (fileType?.toUpperCase() === 'PDF') return true;
  if (url && url.toLowerCase().endsWith('.pdf')) return true;
  return false;
};

const getResourceSubtitle = (
  name: string,
  isPdf: boolean,
  fallbackFileName?: string | null,
) => {
  if (fallbackFileName) return fallbackFileName;
  if (name.includes('وقت') || name.includes('مراجعة')) {
    return 'جدول أسبوعي قابل للطباعة لتنظيم ساعات المراجعة المنزلية';
  }
  if (name.includes('أسلوب') || name.includes('تعلم') || name.includes('تمرين')) {
    return 'استبيان تفاعلي سريع يساعد التلميذ على اكتشاف نمط تعلمه المفضل';
  }
  if (name.includes('دليل') || name.includes('إرشادية') || name.includes('معدل')) {
    return 'مرجع منهجي للمستشار يتضمن محاور الحوار والأسئلة التشخيصية';
  }
  if (name.includes('تحليل') || name.includes('نتائج') || name.includes('مواد')) {
    return 'عرض تحليلي لمعدلات القسم ومقارنة أداء التلميذ في المواد الأساسية';
  }
  return isPdf
    ? 'وثيقة مرجعية قابلة للمعاينة والطباعة'
    : 'رابط ومورد تفاعلي معتمد في الجلسة الإرشادية';
};

export function ResourcePreviewModal({
  open,
  onOpenChange,
  resource,
  interview,
}: ResourcePreviewModalProps) {
  if (!resource) return null;

  const isPdf = isPdfResource(resource.fileType, resource.url);
  const subtitle = getResourceSubtitle(
    resource.nameAr,
    isPdf,
    resource.fileName,
  );
  const classCodeFormatted =
    (interview.student?.classCode
      ? formatClassCodeAr(interview.student.classCode)
      : null) || '2AS-LP1';

  const handleOpenUrl = () => {
    if (resource.url) {
      window.open(resource.url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-6 rounded-3xl text-start" dir="rtl">
        {/* Header */}
        <div className="flex items-start gap-3 pb-4">
          <div
            className={`size-10 rounded-2xl flex items-center justify-center shrink-0 border ${
              resource.category === 'procedure'
                ? 'bg-amber-50 border-amber-200 text-amber-600'
                : resource.category === 'direction'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                : isPdf
                ? 'bg-rose-50 border-rose-100 text-rose-500'
                : 'bg-blue-50 border-blue-100 text-blue-500'
            }`}
          >
            {resource.category === 'procedure' ? (
              <ClipboardList className="size-5" />
            ) : resource.category === 'direction' ? (
              <Compass className="size-5" />
            ) : isPdf ? (
              <FileText className="size-5" />
            ) : (
              <Globe className="size-5" />
            )}
          </div>

          <div className="space-y-1 min-w-0 flex-1 pe-6">
            <div className="flex items-center gap-2 flex-wrap">
              <DialogTitle className="text-sm md:text-base font-bold text-slate-900 truncate">
                {resource.nameAr}
              </DialogTitle>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                  resource.category === 'procedure'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : resource.category === 'direction'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : isPdf
                    ? 'bg-rose-50 text-rose-700 border-rose-200 font-mono'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                }`}
              >
                {resource.category === 'procedure'
                  ? 'إجراء تنفيذي مطلوب'
                  : resource.category === 'direction'
                  ? 'توجيه إرشادي معتمد'
                  : isPdf
                  ? resource.url?.includes('counselor')
                    ? 'PDF • 860 KB'
                    : 'PDF • 420 KB'
                  : resource.fileType || 'صفحة تفاعلية'}
              </span>
            </div>

            <p className="text-xs text-slate-400 font-mono block truncate" dir={resource.url ? 'ltr' : 'rtl'}>
              {resource.url ||
                (resource.category === 'procedure'
                  ? 'بروتوكول التدخل والمتابعة الميدانية'
                  : resource.category === 'direction'
                  ? 'إرشادات بيداغوجية ونفسية موجهة للتلميذ'
                  : '')}
            </p>
          </div>
        </div>

        {/* Modal Body: Switch by Category */}
        {resource.category === 'procedure' ? (
          /* PROCEDURE DETAIL VIEW */
          <div className="rounded-2xl border border-amber-200/90 bg-white p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-amber-100">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0 font-bold text-xs">
                  {resource.index || 1}
                </div>
                <div>
                  <h6 className="text-[11px] font-bold text-slate-800">
                    إجراء تدخلي منسق
                  </h6>
                  <p className="text-[9px] text-slate-400">
                    مرتبط بالحالة التشخيصية #{interview.diagnosisSnapshot?.id ?? '—'}
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                متابعة دورية
              </span>
            </div>

            <div className="py-1 space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                {resource.nameAr}
              </h4>
              <p className="text-xs text-slate-500">
                إجراء عملي منسق ومجدول يهدف لمعالجة المعوقات المرصودة وتأطير التلميذ ميدانياً.
              </p>
            </div>

            {/* 3 Stats Badges in a Row */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  الأطراف المعنية
                </span>
                <span className="text-xs font-bold text-amber-900 block truncate">
                  {resource.nameAr.includes('أستاذ')
                    ? 'الأستاذ الرئيسي'
                    : resource.nameAr.includes('ولي')
                    ? 'ولي الأمر والأسرة'
                    : 'مستشار التوجيه'}
                </span>
              </div>
              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  التوقيت المقترح
                </span>
                <span className="text-xs font-bold text-blue-800 block">
                  خلال هذا الأسبوع
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  سجل التوثيق
                </span>
                <span className="text-xs font-bold text-slate-700 block">
                  ملف المتابعة
                </span>
              </div>
            </div>

            {/* Implementation Steps Box */}
            <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/60 space-y-2">
              <span className="text-[11px] font-bold text-slate-800 block">
                خطوات ومراحل تنفيذ الإجراء:
              </span>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-amber-600 shrink-0" />
                  <span>تحديد الموعد والأطراف المشاركة وتوثيقه في ملف المقابلة.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-amber-600 shrink-0" />
                  <span>متابعة مدى استجابة التلميذ وتطبيق التوصيات الميدانية المتفق عليها.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-amber-600 shrink-0" />
                  <span>تقييم الأثر المباشر في جلسة المتابعة الدورية القادمة.</span>
                </li>
              </ul>
            </div>

            {/* Notice Callout */}
            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] font-medium text-amber-800">
              <AlertCircle className="size-4 text-amber-600 shrink-0" />
              <span>
                يرتبط هذا الإجراء مباشرة بملف متابعة التلميذ لضمان استمرارية الأثر التربوي.
              </span>
            </div>
          </div>
        ) : resource.category === 'direction' ? (
          /* GUIDANCE DIRECTION DETAIL VIEW */
          <div className="rounded-2xl border border-emerald-200/90 bg-white p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-emerald-100">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Check className="size-4 stroke-[2.5]" />
                </div>
                <div>
                  <h6 className="text-[11px] font-bold text-slate-800">
                    توجيه منهجي وبيداغوجي
                  </h6>
                  <p className="text-[9px] text-slate-400">
                    معتمد لتعديل عادات العمل والدافعية
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                توجيه نشط
              </span>
            </div>

            <div className="py-1 space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                {resource.nameAr}
              </h4>
              <p className="text-xs text-slate-500">
                إرشادات بيداغوجية موجهة لبناء عادات مراجعة سليمة وتفادي الإرهاق الذهني.
              </p>
            </div>

            {/* 3 Stats Badges in a Row */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  الهدف البيداغوجي
                </span>
                <span className="text-xs font-bold text-emerald-900 block truncate">
                  تحسين المنهجية
                </span>
              </div>
              <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  أسلوب التقديم
                </span>
                <span className="text-xs font-bold text-purple-800 block">
                  حوار تفاعلي
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  أداة المتابعة
                </span>
                <span className="text-xs font-bold text-slate-700 block">
                  شبكة الملاحظة
                </span>
              </div>
            </div>

            {/* Dialogue & Application Box */}
            <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/60 space-y-2">
              <span className="text-[11px] font-bold text-slate-800 block">
                محاور الحوار والتطبيق مع التلميذ:
              </span>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>توضيح الفائدة العملية المباشرة لهذا التوجيه ومناقشة الصعوبات المتوقعة.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>الاتفاق مع التلميذ على خطوات تدريجية يمكن تطبيقها يومياً ابتداءً من اليوم.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>تضمين هذا التوجيه في بطاقة تنظيم الوقت الأسبوعية للتلميذ.</span>
                </li>
              </ul>
            </div>

            {/* Notice Callout */}
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] font-medium text-emerald-800">
              <Sparkles className="size-4 text-emerald-600 shrink-0" />
              <span>
                نصيحة إرشادية: تشجيع التلميذ ومكافأة التزامه يعزز ترسيخ هذه العادات على المدى الطويل.
              </span>
            </div>
          </div>
        ) : isPdf ? (
          /* PDF DOCUMENT VIEW */
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-2xs">
            {/* Top document bar */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full bg-[#1E435A] text-white flex items-center justify-center shrink-0">
                  <GraduationCap className="size-4" />
                </div>
                <div>
                  <h6 className="text-[11px] font-bold text-slate-800">
                    أورتاشاد – مستند إرشادي رسمي
                  </h6>
                  <p className="text-[9px] text-slate-400">
                    الموسم الدراسي 2026/2027 • المقابلة{' '}
                    {interview.formattedNumber || '003'}
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                صفحة 1 من 2
              </span>
            </div>

            {/* Document Title & Subtitle */}
            <div className="text-center py-2 space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                {resource.nameAr}
              </h4>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>

            {/* Document Skeleton Content */}
            <div className="grid grid-cols-2 gap-3 py-1">
              <div className="border border-slate-100 rounded-xl p-3 bg-slate-50/50 space-y-2">
                <span className="text-[11px] font-bold text-slate-700 block">
                  1. المحور التشخيصي
                </span>
                <div className="space-y-1.5">
                  <div className="h-2 bg-slate-200 rounded w-3/4" />
                  <div className="h-2 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
              <div className="border border-slate-100 rounded-xl p-3 bg-slate-50/50 space-y-2">
                <span className="text-[11px] font-bold text-slate-700 block">
                  2. خطة العمل الأسبوعية
                </span>
                <div className="space-y-1.5">
                  <div className="h-2 bg-slate-200 rounded w-5/6" />
                  <div className="h-2 bg-slate-200 rounded w-2/3" />
                </div>
              </div>
            </div>

            {/* Notice Callout */}
            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] font-medium text-amber-800">
              <AlertCircle className="size-4 text-amber-600 shrink-0" />
              <span>
                يمكن طباعة هذه البطاقة وتسليمها للتلميذ في نهاية المقابلة الإرشادية.
              </span>
            </div>
          </div>
        ) : (
          /* INTERACTIVE WEB TOOL VIEW */
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-2xs">
            {/* Top Browser Bar */}
            <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-slate-300" />
                <span className="size-2 rounded-full bg-slate-300" />
                <span className="size-2 rounded-full bg-slate-300" />
              </div>
              <span
                className="text-xs font-mono text-slate-600 bg-white border border-slate-200 px-4 py-1 rounded-lg"
                dir="ltr"
              >
                orichad.app
                {resource.url?.startsWith('/') ? resource.url : `/${resource.url || ''}`}
              </span>
              <span className="text-[10px] font-bold text-blue-600">
                مباشر
              </span>
            </div>

            {/* Tool Title & Subtitle */}
            <div className="text-center py-2 space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                {resource.nameAr}
              </h4>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>

            {/* 3 Stats Badges in a Row */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  القسم المستهدف
                </span>
                <span className="text-xs font-bold text-blue-900 block font-mono">
                  {classCodeFormatted}
                </span>
              </div>
              <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  حالة الأداة
                </span>
                <span className="text-xs font-bold text-emerald-700 block">
                  جاهزة للتشغيل
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  حفظ النتائج
                </span>
                <span className="text-xs font-bold text-slate-700 block">
                  تلقائي بالملف
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-2">
          <span className="text-[11px] font-medium text-slate-400">
            {resource.category === 'procedure'
              ? 'إجراء تنفيذي معتمد ضمن البروتوكول الإرشادي'
              : resource.category === 'direction'
              ? 'توجيه بيداغوجي ونفسي معتمد في منصة أورتاشاد'
              : isPdf
              ? 'وثيقة PDF جاهزة للمعاينة والطباعة والتحميل'
              : 'صفحة داخلية تفاعلية مرتبطة بمنصة أورتاشاد'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              إغلاق
            </button>
            {resource.category !== 'procedure' && resource.category !== 'direction' && (
              <button
                type="button"
                onClick={handleOpenUrl}
                className="px-4 py-2 rounded-xl bg-[#1E435A] hover:bg-[#163345] text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <ExternalLink className="size-3.5" />
                <span>{isPdf ? 'فتح / تحميل الملف' : 'الانتقال إلى الصفحة'}</span>
              </button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
