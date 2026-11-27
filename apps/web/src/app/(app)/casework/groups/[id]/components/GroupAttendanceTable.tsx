'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Check,
  Plus,
  Search,
  UserMinus,
  X,
} from 'lucide-react';
import { formatClassCodeAr, type GroupView } from '@oriachad/shared';
import { getInitials } from '@/lib/utils';
import {
  computeStudentAttendancePct,
  formatSessionSummary,
  formatShortArabicDate,
} from './group-attendance-utils';

export interface GroupAttendanceTableProps {
  group: GroupView;
  onNewSession: () => void;
  onEditMembers: () => void;
  onRemoveMember: (studentId: number) => void;
}

export function GroupAttendanceTable({
  group,
  onNewSession,
  onEditMembers,
  onRemoveMember,
}: GroupAttendanceTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [showInterviews, setShowInterviews] = useState(true);

  const doneSessions = useMemo(
    () => group.sessions.filter((s) => s.status === 'DONE'),
    [group.sessions],
  );

  const visibleSessions = useMemo(() => {
    if (!showInterviews) return [];
    return [...group.sessions].reverse();
  }, [group.sessions, showInterviews]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    group.members.forEach((m) => {
      if (m.classCode) set.add(m.classCode);
    });
    return Array.from(set).sort();
  }, [group.members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return group.members.filter((m) => {
      if (classFilter && m.classCode !== classFilter) return false;
      if (!q) return true;
      const classAr = m.classCode ? formatClassCodeAr(m.classCode).toLowerCase() : '';
      return (
        m.fullName.toLowerCase().includes(q) ||
        (m.classCode?.toLowerCase().includes(q) ?? false) ||
        classAr.includes(q)
      );
    });
  }, [group.members, searchQuery, classFilter]);

  return (
    <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
      {/* Toolbar */}
      <div className="px-5 py-3.5 border-b border-border/80 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-foreground shrink-0">جدول الحضور والمتابعة</h3>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث باسم التلميذ أو القسم…"
              aria-label="بحث باسم التلميذ أو القسم"
              className="h-9 w-56 rounded-xl border border-input bg-background ps-9 pe-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          {/* Class filter */}
          {availableClasses.length > 0 && (
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="تصفية حسب القسم"
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">كل الأقسام</option>
              {availableClasses.map((code) => (
                <option key={code} value={code}>
                  {formatClassCodeAr(code)}
                </option>
              ))}
            </select>
          )}

          {/* Legend */}
          <div className="hidden md:flex h-9 items-center gap-2.5 rounded-xl border border-border/70 bg-muted/20 px-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="inline-flex size-4 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Check className="size-2.5" />
              </span>
              <span>حاضر</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-flex size-4 items-center justify-center rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                <X className="size-2.5" />
              </span>
              <span>غائب</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-flex size-4 items-center justify-center rounded-full bg-slate-100 text-slate-600 font-bold">
                ·
              </span>
              <span>مبرمجة</span>
            </span>
          </div>

          {/* Toggle interviews in table switch */}
          <button
            type="button"
            role="switch"
            aria-checked={showInterviews}
            onClick={() => setShowInterviews((prev) => !prev)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-background px-3 text-[11px] font-semibold text-foreground hover:bg-muted/40 transition-colors cursor-pointer"
          >
            <span>معاينة {group.sessions.length} مقابلات</span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                showInterviews ? 'bg-primary' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block size-3 rounded-full bg-white shadow-xs transition-transform ${
                  showInterviews ? '-translate-x-3.5' : '-translate-x-0.5'
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Empty sessions banner */}
      {group.members.length > 0 && group.sessions.length === 0 && (
        <div className="px-5 py-3.5 border-b border-border/70 bg-muted/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground shrink-0">
              <Calendar className="size-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-foreground">
                لم يتم تسجيل أي مقابلة إرشادية لهذا الفوج بعد
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                أضف المقابلة الأولى لفتح أعمدة الحضور والغياب التفاعلية لأعضاء الفوج.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNewSession}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="size-3.5" />
            <span>برمجة المقابلة الأولى</span>
          </button>
        </div>
      )}

      {/* Body */}
      {group.members.length === 0 ? (
        <div className="p-10 text-center space-y-3">
          <p className="text-xs text-muted-foreground">لا يوجد تلاميذ في هذا الفوج بعد.</p>
          <button
            type="button"
            onClick={onEditMembers}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>إضافة تلاميذ</span>
          </button>
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="p-8 text-center text-xs text-muted-foreground">
          لا توجد نتائج مطابقة لشروط البحث.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 border-b border-border text-xs">
              <tr>
                <th className="p-3.5 text-start font-semibold text-muted-foreground whitespace-nowrap">
                  التلميذ
                </th>
                <th className="p-3.5 text-center font-semibold text-muted-foreground whitespace-nowrap">
                  القسم
                </th>
                {visibleSessions.map((s) => {
                  const summary = formatSessionSummary(s);
                  return (
                    <th key={s.interviewId} className="p-3 text-center whitespace-nowrap">
                      <Link
                        href={`/casework/interviews/${s.interviewId}`}
                        className="font-bold text-foreground hover:text-primary transition-colors text-xs"
                      >
                        المقابلة {s.number}
                      </Link>
                      <div className="text-[11px] font-normal text-muted-foreground mt-0.5">
                        {formatShortArabicDate(s.date)}
                      </div>
                      {summary && (
                        <div className="text-[10px] font-semibold text-foreground/80 mt-0.5">
                          {summary}
                        </div>
                      )}
                    </th>
                  );
                })}
                {visibleSessions.length > 0 && (
                  <th className="p-3.5 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    نسبة الحضور
                  </th>
                )}
                <th className="p-3.5 text-end font-semibold text-muted-foreground whitespace-nowrap">
                  إجراء
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {filteredMembers.map((m) => {
                const pct = computeStudentAttendancePct(m.studentId, doneSessions);
                const pctBadge =
                  pct === null
                    ? 'border-slate-200 bg-slate-50 text-slate-500'
                    : pct >= 75
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : pct >= 50
                        ? 'border-amber-200 bg-amber-50 text-amber-700'
                        : 'border-rose-200 bg-rose-50 text-rose-700';

                return (
                  <tr key={m.studentId} className="hover:bg-muted/20 transition-colors">
                    <td className="p-3.5 whitespace-nowrap">
                      <Link
                        href={`/data/students/${m.studentId}`}
                        className="inline-flex items-center gap-2.5 text-xs font-semibold text-foreground hover:text-primary transition-colors"
                      >
                        <span className="flex size-7 items-center justify-center rounded-full bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700 shrink-0">
                          {getInitials(m.fullName, false)}
                        </span>
                        <span className="max-w-[260px] truncate" title={m.fullName}>
                          {m.fullName}
                        </span>
                      </Link>
                    </td>

                    <td className="p-3.5 text-center whitespace-nowrap">
                      {m.classCode ? (
                        <span className="inline-flex rounded-md border border-border bg-muted/40 px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                          {formatClassCodeAr(m.classCode)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>

                    {visibleSessions.map((s) => {
                      const a = s.attendance.find((x) => x.studentId === m.studentId);
                      return (
                        <td
                          key={s.interviewId}
                          className="p-3 text-center"
                          aria-label={a ? (a.present ? 'حاضر' : 'غائب') : 'غير مسجل'}
                        >
                          {s.status !== 'DONE' ? (
                            <span className="inline-flex size-6 items-center justify-center rounded-full bg-slate-100 text-slate-500 font-bold text-xs">
                              ·
                            </span>
                          ) : a ? (
                            a.present ? (
                              <span className="inline-flex size-6 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700">
                                <Check className="size-3.5" />
                              </span>
                            ) : (
                              <span className="inline-flex size-6 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700">
                                <X className="size-3.5" />
                              </span>
                            )
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      );
                    })}

                    {visibleSessions.length > 0 && (
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${pctBadge}`}
                        >
                          {pct !== null ? `${pct}%` : '—'}
                        </span>
                      </td>
                    )}

                    <td className="p-3.5 text-end whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onRemoveMember(m.studentId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-destructive/20 hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
                      >
                        <UserMinus className="size-3.5" />
                        <span>إخراج</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="px-5 py-3 border-t border-border/60 bg-muted/10 text-[11px] text-muted-foreground">
        * يُسجَّل الحضور تلقائياً عند اعتماد إنجاز المقابلة من صفحة المقابلة.
      </div>
    </div>
  );
}
