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
  Sparkles,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { InterviewView } from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';
import {
  cleanDisplayUrl,
  getDirectionDetails,
  getPdfDetails,
  getProcedureDetails,
  getWebToolDetails,
  isPdfResource,
} from './resource-guidance';

export interface PreviewResourceItem {
  id: number;
  nameAr: string;
  url?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  category?: 'student' | 'counselor' | 'procedure' | 'direction';
  index?: number;
  badge?: string | null;
  badgeSub?: string | null;
  description?: string | null;
  goal?: string | null;
  method?: string | null;
  tool?: string | null;
  axesTitle?: string | null;
  axes?: string[] | null;
  tip?: string | null;
  party?: string | null;
  timing?: string | null;
  registry?: string | null;
  steps?: string[] | null;
  notice?: string | null;
  sec1Title?: string | null;
  sec1Desc?: string | null;
  sec2Title?: string | null;
  sec2Desc?: string | null;
}

interface ResourcePreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resource: PreviewResourceItem | null;
  interview: InterviewView;
}

export function ResourcePreviewModal({
  open,
  onOpenChange,
  resource,
  interview,
}: ResourcePreviewModalProps) {
  if (!resource) return null;

  const isPdf = isPdfResource(resource.fileType, resource.url);
  const classCodeFormatted =
    (interview.student?.classCode
      ? formatClassCodeAr(interview.student.classCode)
      : null) || '2AS-LP1';

  const handleOpenUrl = () => {
    if (resource.url) {
      window.open(resource.url, '_blank', 'noopener,noreferrer');
    }
  };

  // Specific content calculations based on resource category and name (prioritize DB fields)
  const rawDirDetails =
    resource.category === 'direction'
      ? getDirectionDetails(resource.nameAr)
      : null;
  const dirDetails = rawDirDetails
    ? {
        badge: resource.badge || rawDirDetails.badge,
        badgeSub: resource.badgeSub || rawDirDetails.badgeSub,
        description: resource.description || rawDirDetails.description,
        goal: resource.goal || rawDirDetails.goal,
        method: resource.method || rawDirDetails.method,
        tool: resource.tool || rawDirDetails.tool,
        axesTitle: resource.axesTitle || rawDirDetails.axesTitle,
        axes:
          resource.axes && resource.axes.length > 0
            ? resource.axes
            : rawDirDetails.axes,
        tip: resource.tip || rawDirDetails.tip,
      }
    : null;

  const rawProcDetails =
    resource.category === 'procedure' ? getProcedureDetails(resource.nameAr) : null;
  const procDetails = rawProcDetails
    ? {
        badge: resource.badge || rawProcDetails.badge,
        description: resource.description || rawProcDetails.description,
        party: resource.party || rawProcDetails.party,
        timing: resource.timing || rawProcDetails.timing,
        registry: resource.registry || rawProcDetails.registry,
        steps:
          resource.steps && resource.steps.length > 0
            ? resource.steps
            : rawProcDetails.steps,
        notice: resource.notice || rawProcDetails.notice,
      }
    : null;

  const rawPdfDetails = isPdf ? getPdfDetails(resource.nameAr) : null;
  const pdfDetails = rawPdfDetails
    ? {
        subtitle: resource.description || rawPdfDetails.subtitle,
        sec1Title: resource.sec1Title || rawPdfDetails.sec1Title,
        sec1Desc: resource.sec1Desc || rawPdfDetails.sec1Desc,
        sec2Title: resource.sec2Title || rawPdfDetails.sec2Title,
        sec2Desc: resource.sec2Desc || rawPdfDetails.sec2Desc,
        notice: resource.notice || rawPdfDetails.notice,
      }
    : null;

  const rawWebDetails =
    !isPdf && resource.category !== 'procedure' && resource.category !== 'direction'
      ? getWebToolDetails(resource.nameAr)
      : null;
  const webDetails = rawWebDetails
    ? {
        ...rawWebDetails,
        subtitle: resource.description || rawWebDetails.subtitle,
      }
    : null;

  // Header display subtitle
  const headerSubtitle =
    resource.category === 'procedure'
      ? procDetails?.description || 'بروتوكول التدخل والمتابعة الميدانية'
      : resource.category === 'direction'
      ? dirDetails?.description || 'إرشادات بيداغوجية ونفسية موجهة للتلميذ'
      : isPdf
      ? pdfDetails?.subtitle || 'وثيقة مرجعية قابلة للمعاينة والطباعة'
      : cleanDisplayUrl(resource.url);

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

            <p
              className="text-xs text-slate-400 font-mono block truncate"
              dir={resource.url && !resource.category ? 'ltr' : 'rtl'}
            >
              {headerSubtitle}
            </p>
          </div>
        </div>

        {/* Modal Body: Switch by Category */}
        {resource.category === 'procedure' && procDetails ? (
          /* PROCEDURE DETAIL VIEW */
          <div className="rounded-2xl border border-amber-200/90 bg-white p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-amber-100">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0 font-bold text-xs">
                  {resource.index || 1}
                </div>
                <div>
                  <h6 className="text-[11px] font-bold text-slate-800">
                    {procDetails.badge}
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
              <p className="text-xs text-slate-500 leading-relaxed">
                {procDetails.description}
              </p>
            </div>

            {/* 3 Stats Badges in a Row */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  الأطراف المعنية
                </span>
                <span className="text-xs font-bold text-amber-900 block truncate">
                  {procDetails.party}
                </span>
              </div>
              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  التوقيت المقترح
                </span>
                <span className="text-xs font-bold text-blue-800 block truncate">
                  {procDetails.timing}
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  سجل التوثيق
                </span>
                <span className="text-xs font-bold text-slate-700 block truncate">
                  {procDetails.registry}
                </span>
              </div>
            </div>

            {/* Implementation Steps Box */}
            <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/60 space-y-2">
              <span className="text-[11px] font-bold text-slate-800 block">
                خطوات ومراحل تنفيذ الإجراء:
              </span>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {procDetails.steps.map((st, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="size-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{st}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Notice Callout */}
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] font-medium text-amber-800">
              <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{procDetails.notice}</span>
            </div>
          </div>
        ) : resource.category === 'direction' && dirDetails ? (
          /* GUIDANCE DIRECTION DETAIL VIEW */
          <div className="rounded-2xl border border-emerald-200/90 bg-white p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-emerald-100">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Check className="size-4 stroke-[2.5]" />
                </div>
                <div>
                  <h6 className="text-[11px] font-bold text-slate-800">
                    {dirDetails.badge}
                  </h6>
                  <p className="text-[9px] text-slate-400">
                    {dirDetails.badgeSub}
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
              <p className="text-xs text-slate-500 leading-relaxed">
                {dirDetails.description}
              </p>
            </div>

            {/* 3 Stats Badges in a Row */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  الهدف الأساسي
                </span>
                <span className="text-xs font-bold text-emerald-900 block truncate">
                  {dirDetails.goal}
                </span>
              </div>
              <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  أسلوب التقديم / الفحص
                </span>
                <span className="text-xs font-bold text-purple-800 block truncate">
                  {dirDetails.method}
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  أداة المتابعة / التوثيق
                </span>
                <span className="text-xs font-bold text-slate-700 block truncate">
                  {dirDetails.tool}
                </span>
              </div>
            </div>

            {/* Dialogue & Application Box */}
            <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/60 space-y-2">
              <span className="text-[11px] font-bold text-slate-800 block">
                {dirDetails.axesTitle}
              </span>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {dirDetails.axes.map((ax, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{ax}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Notice Callout */}
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] font-medium text-emerald-800">
              <Sparkles className="size-4 text-emerald-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{dirDetails.tip}</span>
            </div>
          </div>
        ) : isPdf && pdfDetails ? (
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
              <p className="text-xs text-slate-500 leading-relaxed">
                {pdfDetails.subtitle}
              </p>
            </div>

            {/* Document Section Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-1">
              <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/50 space-y-2">
                <span className="text-[11px] font-bold text-slate-800 block">
                  {pdfDetails.sec1Title}
                </span>
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  {pdfDetails.sec1Desc}
                </p>
                <div className="space-y-1.5 pt-1">
                  <div className="h-1.5 bg-slate-200 rounded w-4/5" />
                  <div className="h-1.5 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
              <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/50 space-y-2">
                <span className="text-[11px] font-bold text-slate-800 block">
                  {pdfDetails.sec2Title}
                </span>
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  {pdfDetails.sec2Desc}
                </p>
                <div className="space-y-1.5 pt-1">
                  <div className="h-1.5 bg-slate-200 rounded w-5/6" />
                  <div className="h-1.5 bg-slate-200 rounded w-2/3" />
                </div>
              </div>
            </div>

            {/* Notice Callout */}
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] font-medium text-amber-800">
              <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{pdfDetails.notice}</span>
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
                className="text-xs font-mono text-slate-600 bg-white border border-slate-200 px-4 py-1 rounded-lg max-w-[280px] truncate"
                dir="ltr"
              >
                {cleanDisplayUrl(resource.url)}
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
              <p className="text-xs text-slate-500 leading-relaxed">
                {webDetails?.subtitle || 'مورد تفاعلي معتمد في الجلسة الإرشادية'}
              </p>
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
                <span className="text-[10px] text-slate-500 block truncate">
                  {webDetails?.field || 'حالة الأداة'}
                </span>
                <span className="text-xs font-bold text-emerald-700 block truncate">
                  {webDetails?.fieldVal || 'جاهزة للتشغيل'}
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  حفظ النتائج
                </span>
                <span className="text-xs font-bold text-slate-700 block truncate">
                  {webDetails?.saving || 'تلقائي بالملف'}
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
