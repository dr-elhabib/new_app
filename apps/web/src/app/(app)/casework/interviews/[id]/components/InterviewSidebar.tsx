'use client';

import Link from 'next/link';
import {
  FolderOpen,
  Activity,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';
import type { InterviewView, FollowUpRow } from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';

interface InterviewSidebarProps {
  interview: InterviewView;
  linkedFollowUp: FollowUpRow | null;
  timerRunning: boolean;
  timerFormatted: string;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  studentSupportsCount: number;
  counselorSupportsCount: number;
  proceduresCount: number;
  directionShedsCount: number;
  totalSelectedSupports: number;
  quickNote: string;
  setQuickNote: (val: string) => void;
  onAddQuickNote: () => void;
  notesSavingStatus?: 'saved' | 'saving' | 'error';
  quickNotesList: Array<{ id: string; time: string; text: string }>;
  onCreateFollowUp: () => void;
  getInitials: (name?: string | null) => string;
}

export function InterviewSidebar({
  interview,
  linkedFollowUp,
  timerRunning,
  timerFormatted,
  onToggleTimer,
  onResetTimer,
  studentSupportsCount,
  counselorSupportsCount,
  proceduresCount,
  directionShedsCount,
  totalSelectedSupports,
  quickNote,
  setQuickNote,
  onAddQuickNote,
  notesSavingStatus = 'saved',
  quickNotesList,
  onCreateFollowUp,
  getInitials,
}: InterviewSidebarProps) {
  return (
    <div className="lg:col-span-4 space-y-4">
      {/* Card 1: المتابعة المرتبطة */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <FolderOpen className="size-4 text-blue-600" />
            <span>المتابعة المرتبطة</span>
          </div>
          <span className="rounded-full bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.2 text-[10px] font-bold">
            • نشطة
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
              {getInitials(interview.student?.fullName)}
            </div>
            <div>
              <div className="text-xs font-bold text-slate-800">{interview.student?.fullName ?? 'تلميذ'}</div>
              <div className="text-[10px] text-slate-400">
                {interview.student?.classCode ? formatClassCodeAr(interview.student.classCode) : ''} • #{interview.student?.id ?? ''}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            {linkedFollowUp?.description ??
              linkedFollowUp?.titleAr ??
              'متابعة دراسية مبرمجة بسبب رصد قسم بمعدل عام دون المتوسط خلال تقييم الفصل الأول.'}
          </p>

          {interview.followUpId ? (
            <Link
              href={`/casework/follow-ups/${interview.followUpId}`}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
            >
              <span>عرض المتابعة</span>
              <span>←</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={onCreateFollowUp}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs cursor-pointer"
            >
              <span>فتح متابعة</span>
              <span>←</span>
            </button>
          )}
        </div>
      </div>

      {/* Card 2: ملخص الجلسة المباشر */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Activity className="size-4 text-emerald-600" />
            <span>ملخص الجلسة المباشر</span>
          </div>
          <span className={`text-[10px] font-bold ${timerRunning ? 'text-emerald-600' : 'text-slate-400'}`}>
            {timerRunning ? 'قيد التسجيل' : 'متوقف مؤقتاً'}
          </span>
        </div>

        {/* Big Timer Display */}
        <div className="flex items-center justify-between bg-slate-50 rounded-xl p-3 border border-slate-200/80">
          <div className="font-mono text-2xl font-black text-slate-900 tracking-wider">
            {timerFormatted}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTimer}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer ${
                timerRunning ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#1E435A] hover:bg-[#163345]'
              }`}
            >
              {timerRunning ? <Pause className="size-3" /> : <Play className="size-3 fill-current" />}
              <span>{timerRunning ? 'إيقاف' : 'تشغيل'}</span>
            </button>
            <button
              type="button"
              onClick={onResetTimer}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              title="إعادة ضبط الموقت"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Selected Resource Counters (2x2 Grid) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-700">السندات الإرشادية المختارة</span>
            <span className="text-[11px] font-bold text-slate-500">
              <span className="font-mono">{totalSelectedSupports}</span> مختار
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center text-xs">
            <div className="p-2 rounded-xl bg-blue-50/60 border border-blue-100">
              <div className="text-[10px] text-blue-700 font-medium">سند التلميذ</div>
              <div className="text-sm font-bold text-blue-900 font-mono">{studentSupportsCount}</div>
            </div>
            <div className="p-2 rounded-xl bg-purple-50/60 border border-purple-100">
              <div className="text-[10px] text-purple-700 font-medium">سند المستشار</div>
              <div className="text-sm font-bold text-purple-900 font-mono">{counselorSupportsCount}</div>
            </div>
            <div className="p-2 rounded-xl bg-amber-50/60 border border-amber-100">
              <div className="text-[10px] text-amber-700 font-medium">الإجراءات</div>
              <div className="text-sm font-bold text-amber-900 font-mono">{proceduresCount}</div>
            </div>
            <div className="p-2 rounded-xl bg-emerald-50/60 border border-emerald-100">
              <div className="text-[10px] text-emerald-700 font-medium">التوجيهات</div>
              <div className="text-sm font-bold text-emerald-900 font-mono">{directionShedsCount}</div>
            </div>
          </div>
        </div>

        {/* Quick Note Input */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-700">حالة الملاحظات:</span>
            <span
              className={`text-[10px] font-semibold ${
                notesSavingStatus === 'saving'
                  ? 'text-amber-600'
                  : notesSavingStatus === 'error'
                  ? 'text-rose-600'
                  : 'text-emerald-700'
              }`}
            >
              {notesSavingStatus === 'saving'
                ? '• جاري الحفظ في القاعدة…'
                : notesSavingStatus === 'error'
                ? '• تعذر الحفظ'
                : '• محفوظة في القاعدة'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="search"
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onAddQuickNote();
                }
              }}
              placeholder="تدوين ملاحظة سريعة مع التوقيت..."
              disabled={notesSavingStatus === 'saving'}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400 disabled:bg-slate-50 disabled:text-slate-400"
            />
            <button
              type="button"
              disabled={notesSavingStatus === 'saving' || !quickNote.trim()}
              onClick={onAddQuickNote}
              className="rounded-xl bg-[#1E435A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#163345] transition-colors cursor-pointer disabled:opacity-50"
            >
              {notesSavingStatus === 'saving' ? 'جاري الحفظ…' : 'تسجيل'}
            </button>
          </div>
        </div>

        {/* Live Activity Timeline */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="text-[11px] font-bold text-slate-400">سجل النشاط المباشر</div>
          <div className="space-y-2 text-xs">
            {quickNotesList.map((qn) => (
              <div key={qn.id} className="flex items-start gap-2 text-slate-700">
                <span className="size-2 rounded-full bg-blue-500 mt-1 shrink-0" />
                <div>
                  <p className="font-medium">{qn.text}</p>
                  <span className="text-[10px] text-slate-400 font-mono">اليوم • {qn.time}</span>
                </div>
              </div>
            ))}
            <div className="flex items-start gap-2 text-slate-700">
              <span className="size-2 rounded-full bg-emerald-500 mt-1 shrink-0" />
              <div>
                <p className="font-medium">تم تغيير حالة المقابلة إلى &quot;{interview.status === 'IN_PROGRESS' ? 'جارية' : interview.status === 'DONE' ? 'منجزة' : 'مبرمجة'}&quot;</p>
                <span className="text-[10px] text-slate-400">اليوم 23:58</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-slate-700">
              <span className="size-2 rounded-full bg-blue-500 mt-1 shrink-0" />
              <div>
                <p className="font-medium">بدأت المقابلة الإرشادية وتفعيل وضع العرض النشط للسندات</p>
                <span className="text-[10px] text-slate-400">اليوم 10:30</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-slate-700">
              <span className="size-2 rounded-full bg-slate-400 mt-1 shrink-0" />
              <div>
                <p className="font-medium">تم إنشاء المقابلة الإرشادية وربطها بالملف #{interview.student?.id ?? interview.studentId ?? '—'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
