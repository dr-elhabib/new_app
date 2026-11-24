'use client';

import { Check } from 'lucide-react';
import type { InterviewView } from '@oriachad/shared';
import { SyncPill } from '@/components/casework/SyncPill';

interface InterviewStatusPipelineProps {
  interview: InterviewView;
  timerFormatted: string;
  onSynced: () => void;
  onReopen?: () => void;
}

export function InterviewStatusPipeline({
  interview,
  timerFormatted,
  onSynced,
  onReopen,
}: InterviewStatusPipelineProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          تنفيذ إجراء المقابلات الإرشادية رقم {interview.formattedNumber ?? `#${interview.number}`}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">
            ملف #{interview.student?.id ?? interview.studentId ?? '—'}
          </span>
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
              interview.kind === 'INDIVIDUAL'
                ? 'bg-blue-50 text-blue-700 border border-blue-100'
                : 'bg-purple-50 text-purple-700 border border-purple-100'
            }`}
          >
            {interview.kind === 'INDIVIDUAL' ? 'فردية' : 'جماعية'}
          </span>

          {interview.status === 'SCHEDULED' && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
              • مبرمجة
            </span>
          )}
          {interview.status === 'IN_PROGRESS' && (
            <>
              <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                • جارية الآن
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-700 font-mono">
                • {timerFormatted} مدة الجلسة
              </span>
            </>
          )}
          {interview.status === 'DONE' && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              • منجزة
            </span>
          )}
          {interview.status === 'CANCELLED' && (
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              • ملغاة
            </span>
          )}
          <SyncPill onSynced={onSynced} />
        </div>
      </div>

      {/* Connected Stepper */}
      <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
        {/* Stage 1: مبرمجة */}
        <div
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-colors ${
            interview.status === 'SCHEDULED'
              ? 'bg-[#1E435A] text-white shadow-xs'
              : interview.status === 'IN_PROGRESS' || interview.status === 'DONE'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                : 'bg-slate-100 text-slate-500'
          }`}
        >
          {interview.status === 'IN_PROGRESS' || interview.status === 'DONE' ? (
            <Check className="size-3 stroke-[2.5]" />
          ) : (
            <span className="font-mono text-[11px]">1</span>
          )}
          <span>مبرمجة</span>
        </div>

        <div className="w-5 h-0.5 bg-slate-200" />

        {/* Stage 2: جارية */}
        {interview.status === 'DONE' && onReopen ? (
          <button
            type="button"
            onClick={onReopen}
            title="تحويل المقابلة إلى جارية"
            className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-colors bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-sky-50 hover:text-sky-800 hover:border-sky-300 cursor-pointer"
          >
            <Check className="size-3 stroke-[2.5]" />
            <span>جارية</span>
          </button>
        ) : (
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-colors ${
              interview.status === 'IN_PROGRESS'
                ? 'bg-[#1E435A] text-white shadow-xs'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <span className="font-mono text-[11px]">2</span>
            <span>جارية</span>
          </div>
        )}

        <div className="w-5 h-0.5 bg-slate-200" />

        {/* Stage 3: منجزة */}
        <div
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-colors ${
            interview.status === 'DONE'
              ? 'bg-[#1E435A] text-white shadow-xs'
              : 'bg-slate-100 text-slate-500'
          }`}
        >
          <span className="font-mono text-[11px]">3</span>
          <span>منجزة</span>
        </div>
      </div>
    </div>
  );
}
