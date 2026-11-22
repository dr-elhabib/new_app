'use client';

import { Calendar, Stethoscope, Users } from 'lucide-react';
import type { InterviewView } from '@oriachad/shared';

interface InterviewInfoCardsProps {
  interview: InterviewView;
  onOpenEdit: () => void;
}

export function InterviewInfoCards({ interview, onOpenEdit }: InterviewInfoCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {/* Card 1: Date & Time */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400">تاريخ المقابلة</span>
          <Calendar className="size-4 text-blue-600" />
        </div>
        <div className="text-xs font-bold text-slate-800">
          {interview.conductedAt
            ? new Date(interview.conductedAt).toLocaleDateString('ar-DZ')
            : interview.scheduledAt
              ? new Date(interview.scheduledAt).toLocaleDateString('ar-DZ')
              : 'لم يحدد بعد'}
        </div>
        {interview.status === 'SCHEDULED' && (
          <button
            type="button"
            onClick={onOpenEdit}
            className="text-[10px] font-semibold text-blue-600 hover:underline cursor-pointer"
          >
            تغيير
          </button>
        )}
      </div>

      {/* Card 2: Diagnosis */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400">التشخيص</span>
          <Stethoscope className="size-4 text-purple-600" />
        </div>
        <div className="text-xs font-bold text-slate-800 truncate" title={interview.diagnosisSnapshot?.titleAr}>
          {interview.diagnosisSnapshot?.titleAr || '— بلا تشخيص —'}
        </div>
        {interview.diagnosisSnapshot?.categoryAr && (
          <span className="inline-block text-[10px] text-purple-700 font-medium">
            {interview.diagnosisSnapshot.categoryAr}
          </span>
        )}
      </div>

      {/* Card 3: Kind */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400">نوع المقابلة</span>
          <Users className="size-4 text-emerald-600" />
        </div>
        <div className="text-xs font-bold text-slate-800">
          {interview.kind === 'INDIVIDUAL' ? 'فردية مع التلميذ' : 'جماعية مع الفوج'}
        </div>
      </div>
    </div>
  );
}
