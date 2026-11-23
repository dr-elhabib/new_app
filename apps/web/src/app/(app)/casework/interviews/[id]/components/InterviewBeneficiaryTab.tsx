'use client';

import Link from 'next/link';
import { FileText, Plus } from 'lucide-react';
import type { InterviewView } from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';

interface InterviewBeneficiaryTabProps {
  interview: InterviewView;
  getInitials: (name?: string | null) => string;
}

export function InterviewBeneficiaryTab({
  interview,
  getInitials,
}: InterviewBeneficiaryTabProps) {
  return (
    <div className="p-6 space-y-4">
      {interview.student ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="size-12 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-bold text-base flex items-center justify-center shrink-0">
              {getInitials(interview.student.fullName)}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">{interview.student.fullName}</h3>
                <span className="text-xs text-slate-400 font-mono">#{interview.student.id}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {interview.student.classCode && (
                  <span className="rounded-md bg-slate-100 text-slate-700 px-2 py-0.5 text-xs font-medium">
                    {formatClassCodeAr(interview.student.classCode)}
                  </span>
                )}
                {(() => {
                  const manifestationItems =
                    interview.diagnosisSnapshot?.items &&
                    interview.diagnosisSnapshot.items.length > 0
                      ? interview.diagnosisSnapshot.items.map((i) => i.titleAr)
                      : interview.diagnosisSnapshot?.titleAr
                        ? interview.diagnosisSnapshot.titleAr
                            .split(' • ')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        : [];

                  return manifestationItems.map((title, idx) => (
                    <span
                      key={idx}
                      className="rounded-md bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <span className="size-1 rounded-full bg-purple-600" />
                      <span>{title}</span>
                    </span>
                  ));
                })()}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/casework/cards/${interview.student.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors shadow-xs"
            >
              <FileText className="size-3.5" />
              <span>بطاقة التلميذ</span>
            </Link>
            <Link
              href={`/students/${interview.student.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
            >
              <span>الملف المدرسي</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="p-8 text-center text-slate-400 text-xs">لا يوجد طالب محدد لهذه المقابلة.</div>
      )}

      {/* Group Attendance if available */}
      {interview.attendance && interview.attendance.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
          <h4 className="text-xs font-bold text-slate-700">أعضاء الفوج الحاضرون ({interview.attendance.length})</h4>
          <div className="divide-y divide-slate-100">
            {interview.attendance.map((a) => (
              <div key={a.studentId} className="flex items-center justify-between py-2 text-xs">
                <span className="font-semibold text-slate-800">{a.fullName ?? `#${a.studentId}`}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    a.present ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                  }`}
                >
                  {a.present ? 'حاضر' : 'غائب'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 hover:border-slate-400 bg-slate-50/50 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Plus className="size-3.5" />
        <span>إضافة مشارك</span>
      </button>
    </div>
  );
}
