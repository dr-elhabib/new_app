'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { FileText, Plus, X } from 'lucide-react';
import type { InterviewView } from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';
import { SearchSelection, type SearchSelectionOption } from '@/components/ui/form/search-selection';
import { studentsService } from '@/services/students.service';

interface InterviewBeneficiaryTabProps {
  interview: InterviewView;
  getInitials: (name?: string | null) => string;
  onToggleAttendance?: (studentId: number) => void;
  onAddParticipant?: (studentId: number) => Promise<void> | void;
}

export function InterviewBeneficiaryTab({
  interview,
  getInitials,
  onToggleAttendance,
  onAddParticipant,
}: InterviewBeneficiaryTabProps) {
  const isReadonly = interview.status === 'DONE' || interview.status === 'CANCELLED';
  const [addingOpen, setAddingOpen] = useState(false);
  const [selectedParticipantId, setSelectedParticipantId] = useState<number | null>(null);
  const [addingBusy, setAddingBusy] = useState(false);

  const handleStudentSearch = useCallback(
    async (query: string): Promise<SearchSelectionOption<number>[]> => {
      const existingIds = new Set<number>([
        ...(interview.studentId ? [interview.studentId] : []),
        ...(interview.attendance ?? []).map((a) => a.studentId),
      ]);
      const results = await studentsService.search(query.trim());
      return results
        .filter((s) => !existingIds.has(s.id))
        .map((s) => ({
          value: s.id,
          label: s.fullName,
          description: s.classCode ? formatClassCodeAr(s.classCode) : 'متمدرس',
          raw: s.id,
        }));
    },
    [interview.studentId, interview.attendance],
  );

  const handleConfirmAdd = async () => {
    if (!selectedParticipantId || !onAddParticipant) return;
    setAddingBusy(true);
    try {
      await onAddParticipant(selectedParticipantId);
      setSelectedParticipantId(null);
      setAddingOpen(false);
    } finally {
      setAddingBusy(false);
    }
  };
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
              href={`/data/students/${interview.student.id}`}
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
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-700">
              أعضاء الفوج والمشاركون ({interview.attendance.filter((a) => a.present).length}/
              {interview.attendance.length} حاضر)
            </h4>
            {!isReadonly && onToggleAttendance && (
              <span className="text-[11px] text-slate-400">اضغط على الحالة لتغيير الحضور</span>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {interview.attendance.map((a) => (
              <div key={a.studentId} className="flex items-center justify-between py-2 text-xs">
                <span className="font-semibold text-slate-800">{a.fullName ?? `#${a.studentId}`}</span>
                {!isReadonly && onToggleAttendance ? (
                  <button
                    type="button"
                    onClick={() => onToggleAttendance(a.studentId)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                      a.present
                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                        : 'bg-red-100 text-red-800 hover:bg-red-200'
                    }`}
                  >
                    {a.present ? 'حاضر' : 'غائب'}
                  </button>
                ) : (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      a.present ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {a.present ? 'حاضر' : 'غائب'}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!isReadonly && onAddParticipant && (
        addingOpen ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">إضافة مشارك إلى المقابلة</span>
              <button
                type="button"
                onClick={() => {
                  setAddingOpen(false);
                  setSelectedParticipantId(null);
                }}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <SearchSelection
              value={selectedParticipantId ?? undefined}
              onChange={(val) => setSelectedParticipantId(val !== null ? Number(val) : null)}
              onSearch={handleStudentSearch}
              placeholder="ابحث عن تلميذ لإضافته..."
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddingOpen(false);
                  setSelectedParticipantId(null);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={!selectedParticipantId || addingBusy}
                onClick={handleConfirmAdd}
                className="rounded-xl bg-[#1E435A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#163345] disabled:opacity-50 cursor-pointer"
              >
                {addingBusy ? 'جاري الإضافة…' : 'إضافة'}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAddingOpen(true)}
            className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 hover:border-slate-400 bg-slate-50/50 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>إضافة مشارك</span>
          </button>
        )
      )}
    </div>
  );
}
