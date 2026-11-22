'use client';

import Link from 'next/link';
import {
  Play,
  CheckCircle,
  FileText,
  Printer,
  Edit,
  MoreHorizontal,
  X,
} from 'lucide-react';
import type { InterviewView } from '@oriachad/shared';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';

interface InterviewHeaderProps {
  interview: InterviewView;
  onStart: () => void;
  onConduct: () => void;
  onEdit: () => void;
  onPrint: () => void;
  onCancel: () => void;
}

export function InterviewHeader({
  interview,
  onStart,
  onConduct,
  onEdit,
  onPrint,
  onCancel,
}: InterviewHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-transparent pb-1">
      {/* Right side: Breadcrumbs */}
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Link href="/casework/interviews" className="hover:text-slate-700 transition-colors">
            المقابلات
          </Link>
          <span>/</span>
          <span className="text-slate-600 font-semibold">
            المقابلة {interview.formattedNumber ?? `#${interview.number}`}
          </span>
        </div>
        <Link
          href="/casework/interviews"
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors"
        >
          <span>← العودة إلى المقابلات</span>
        </Link>
      </div>

      {/* Left side: Action Buttons */}
      <div className="flex items-center gap-2">
        {interview.status === 'SCHEDULED' && (
          <>
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E435A] px-4 py-2 text-xs font-bold text-white hover:bg-[#163345] shadow-xs transition-colors"
            >
              <Play className="size-3.5 fill-current" />
              <span>بدء المقابلة</span>
            </button>
            <button
              type="button"
              onClick={onConduct}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs transition-colors"
            >
              <CheckCircle className="size-3.5" />
              <span>تسجيل الإنجاز</span>
            </button>
          </>
        )}

        {interview.status === 'IN_PROGRESS' && (
          <button
            type="button"
            onClick={onConduct}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs transition-colors"
          >
            <CheckCircle className="size-3.5" />
            <span>تسجيل الإنجاز</span>
          </button>
        )}

        {interview.status === 'DONE' && (
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1E435A] px-4 py-2 text-xs font-bold text-white hover:bg-[#163345] shadow-xs transition-colors"
          >
            <FileText className="size-3.5" />
            <span>طباعة المحضر</span>
          </button>
        )}

        {/* Secondary Actions */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="size-8 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors"
              title="خيارات إضافية"
            >
              <MoreHorizontal className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-lg text-start z-50">
            <DropdownMenuItem
              onClick={onEdit}
              className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer rounded-lg"
            >
              <Edit className="size-3.5" />
              <span>تعديل البيانات</span>
            </DropdownMenuItem>
            {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
              <DropdownMenuItem
                onClick={onCancel}
                className="flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 cursor-pointer rounded-lg"
              >
                <X className="size-3.5" />
                <span>إلغاء المقابلة</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
        >
          <Edit className="size-3.5 text-slate-500" />
          <span>تعديل</span>
        </button>

        <button
          type="button"
          onClick={onPrint}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
        >
          <Printer className="size-3.5 text-slate-500" />
          <span>طباعة</span>
        </button>

        {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 shadow-xs transition-colors"
          >
            <X className="size-3.5" />
            <span>إلغاء</span>
          </button>
        )}
      </div>
    </div>
  );
}
