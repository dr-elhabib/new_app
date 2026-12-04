'use client';

import { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  Coffee,
  GraduationCap,
  RotateCcw,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  type ClassDetail,
  PERIOD_TIMES,
  type SchoolDay,
  type SchoolSlot,
  classNeedsSpecialty,
  formatClassCodeAr,
} from '@oriachad/shared';
import { ClassBreakSlotsDialog } from '@/components/classes/ClassBreakSlotsDialog';
import { ClassHeadTeacherDialog } from '@/components/classes/ClassHeadTeacherDialog';
import { ClassPresidentDialog } from '@/components/classes/ClassPresidentDialog';
import { ClassSpecialtyDialog } from '@/components/classes/ClassSpecialtyDialog';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { getInitials } from '@/lib/utils';
import { classesService } from '@/services/classes.service';

const SCHOOL_DAYS: Array<{ day: SchoolDay; label: string }> = [
  { day: 0, label: 'الأحد' },
  { day: 1, label: 'الإثنين' },
  { day: 2, label: 'الثلاثاء' },
  { day: 3, label: 'الأربعاء' },
  { day: 4, label: 'الخميس' },
];

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export default function ClassDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams =
    params && typeof (params as unknown as Promise<{ id: string }>).then === 'function'
      ? use(params)
      : (params as unknown as { id: string });
  const classId = Number(resolvedParams?.id);

  const [cls, setCls] = useState<ClassDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [breakDialogOpen, setBreakDialogOpen] = useState(false);
  const [headTeacherDialogOpen, setHeadTeacherDialogOpen] = useState(false);
  const [presidentDialogOpen, setPresidentDialogOpen] = useState(false);
  const [specialtyDialogOpen, setSpecialtyDialogOpen] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setLoading(true);
    classesService
      .getById(classId)
      .then((data) => {
        setCls(data);
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل بيانات القسم',
        });
      })
      .finally(() => setLoading(false));
  }, [classId]);

  const breakSlotsByDay = useMemo(() => {
    const map = new Map<SchoolDay, SchoolSlot[]>();
    for (const { day } of SCHOOL_DAYS) {
      map.set(day, []);
    }
    for (const slot of cls?.breakSlots ?? []) {
      const list = map.get(slot.day);
      if (list) list.push(slot);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.period - b.period);
    }
    return map;
  }, [cls?.breakSlots]);

  if (loading) {
    return (
      <div className="py-16 text-center text-muted-foreground text-sm">جاري تحميل بيانات القسم…</div>
    );
  }

  if (!cls) {
    return (
      <div className="py-16 text-center space-y-4">
        <p className="text-muted-foreground">القسم غير موجود أو تمت أرشفته.</p>
        <Link href="/data/classes" className="text-primary hover:underline text-sm font-medium">
          ← العودة لقائمة الأقسام
        </Link>
      </div>
    );
  }

  const boysPct = pct(cls.boys, cls.headcount);
  const girlsPct = pct(cls.girls, cls.headcount);
  const repeatersPct = pct(cls.repeaters, cls.headcount);

  return (
    <div className="space-y-5 pb-12">
      <h1 className="sr-only">{formatClassCodeAr(cls.code)}</h1>

      {/* Control Panel / Breadcrumb */}
      <ControlPanel
        breadcrumbs={[
          { label: 'تسجيل بيانات', href: '/data/classes' },
          { label: 'الأقسام', href: '/data/classes' },
          { label: formatClassCodeAr(cls.code) },
        ]}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href={`/data/students?classId=${cls.id}`}
              className="inline-flex h-9 items-center justify-center rounded-xl bg-primary text-primary-foreground px-3.5 text-xs font-semibold hover:bg-primary/90 transition-colors gap-1.5 shadow-xs"
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>عرض تلاميذ القسم ({cls.headcount})</span>
            </Link>
            <Link
              href="/data/classes"
              className="inline-flex h-9 items-center justify-center rounded-xl border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors gap-1.5 shadow-xs"
            >
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
              <span>العودة للأقسام</span>
            </Link>
          </div>
        }
      />

      {/* Status Message */}
      {msg && (
        <div
          role="alert"
          className={`px-4 py-3 rounded-2xl text-xs font-medium border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button
            type="button"
            onClick={() => setMsg(null)}
            aria-label="إغلاق التنبيه"
            className="font-bold text-base px-2 hover:opacity-70"
          >
            ×
          </button>
        </div>
      )}

      {/* Hero Overview & KPI Stats */}
      <div className="bg-card rounded-2xl border border-border shadow-xs p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-xs">
              <GraduationCap className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                  {formatClassCodeAr(cls.code)}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                  {cls.levelNameAr}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-mono font-medium">
                  {cls.code}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1.5 font-medium flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                <span>الشعبة:</span>
                <span className="font-bold text-foreground">{cls.streamNameAr || 'عام'}</span>
              </p>
              {classNeedsSpecialty(cls.code) && (
                <p className="text-xs text-muted-foreground mt-1 font-medium flex flex-wrap items-center gap-1.5">
                  <span>التخصص:</span>
                  <span className="font-bold text-foreground">
                    {cls.specialtyNameAr ?? 'بلا تخصص'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSpecialtyDialogOpen(true)}
                    className="text-xs font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
                  >
                    {cls.specialtyNameAr ? 'تغيير التخصص' : 'تحديد التخصص'}
                  </button>
                </p>
              )}
            </div>
          </div>

          {cls.headcount > 0 && (
            <div className="sm:w-56 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                <span>توزيع الجنس</span>
                <span className="tabular-nums">
                  {boysPct}% ذكور · {girlsPct}% إناث
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-pink-100 overflow-hidden flex">
                <div
                  className="h-full bg-blue-500 transition-[width] duration-300"
                  style={{ width: `${boysPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* 4 KPI Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="border border-border/80 rounded-2xl p-4 bg-background flex items-center gap-3.5 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center text-stone-700 shrink-0">
              <Users className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-muted-foreground block text-xs font-medium">إجمالي التلاميذ</span>
              <strong className="text-xl font-bold text-foreground tabular-nums">{cls.headcount}</strong>
            </div>
          </div>

          <div className="border border-blue-200/70 rounded-2xl p-4 bg-blue-50/35 flex items-center gap-3.5 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-blue-100/90 flex items-center justify-center text-blue-600 shrink-0">
              <UserCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-blue-900/75 block text-xs font-medium">ذكور</span>
              <div className="flex items-baseline gap-1.5">
                <strong className="text-xl font-bold text-blue-700 tabular-nums">{cls.boys}</strong>
                {cls.headcount > 0 && (
                  <span className="text-[11px] font-medium text-blue-600/80 tabular-nums">
                    ({boysPct}%)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="border border-pink-200/70 rounded-2xl p-4 bg-pink-50/35 flex items-center gap-3.5 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-pink-100/90 flex items-center justify-center text-pink-600 shrink-0">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-pink-900/75 block text-xs font-medium">إناث</span>
              <div className="flex items-baseline gap-1.5">
                <strong className="text-xl font-bold text-pink-700 tabular-nums">{cls.girls}</strong>
                {cls.headcount > 0 && (
                  <span className="text-[11px] font-medium text-pink-600/80 tabular-nums">
                    ({girlsPct}%)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="border border-amber-200/70 rounded-2xl p-4 bg-amber-50/35 flex items-center gap-3.5 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-amber-100/90 flex items-center justify-center text-amber-600 shrink-0">
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-amber-900/75 block text-xs font-medium">معيدين</span>
              <div className="flex items-baseline gap-1.5">
                <strong className="text-xl font-bold text-amber-700 tabular-nums">
                  {cls.repeaters}
                </strong>
                {cls.headcount > 0 && (
                  <span className="text-[11px] font-medium text-amber-700/75 tabular-nums">
                    ({repeatersPct}%)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Information Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Teaching Staff & Head Teacher Card */}
        <section className="lg:col-span-7 bg-card rounded-2xl border border-border shadow-xs p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-foreground">الهيئة التربوية للقسم</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                الأستاذ الرئيسي المنسق والأساتذة المسندون لهذا القسم
              </p>
            </div>

            <button
              type="button"
              onClick={() => setHeadTeacherDialogOpen(true)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-input bg-background px-3.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors gap-2 shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
              <span>تعيين / استيراد الأساتذة</span>
            </button>
          </div>

          {/* Head Teacher Highlight */}
          <div className="rounded-xl border border-border bg-muted/25 p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shrink-0">
              {cls.headTeacher ? (
                getInitials(cls.headTeacher.fullName)
              ) : (
                <UserPlus className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-muted-foreground font-medium">الأستاذ الرئيسي المنسق:</span>
                <span className="font-bold text-foreground text-sm truncate">
                  {cls.headTeacher ? cls.headTeacher.fullName : 'لم يتم تعيين أستاذ رئيسي بعد'}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {cls.headTeacher
                  ? 'يتولى تنسيق المتابعة البيداغوجية والتربوية للقسم.'
                  : 'يتاح تعيين الأساتذة والمسؤولين عند استيراد قائمة الأساتذة.'}
              </p>
            </div>
          </div>

          {/* Student Class President Highlight */}
          <div className="rounded-xl border border-amber-200/70 bg-amber-50/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-800 border border-amber-200/80 flex items-center justify-center text-xs font-bold shrink-0">
                {cls.presidentStudent ? (
                  getInitials(cls.presidentStudent.fullName)
                ) : (
                  <Award className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-amber-900/75 font-medium">مندوب القسم:</span>
                  <span className="font-bold text-foreground text-sm truncate">
                    {cls.presidentStudent
                      ? cls.presidentStudent.fullName
                      : 'لم يتم تعيين مندوب للقسم بعد'}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  التلميذ الممثل للقسم في الأنشطة والاجتماعات التربوية.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPresidentDialogOpen(true)}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-amber-200/80 bg-white px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-50 transition-colors gap-1.5 shadow-2xs"
            >
              <Award className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              <span>{cls.presidentStudent ? 'تغيير المندوب' : 'تعيين مندوب القسم'}</span>
            </button>
          </div>

          {/* Assigned Professors List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                أساتذة القسم ({cls.professors.length})
              </span>
              <Link href="/data/professors" className="text-primary hover:underline font-medium">
                إدارة الأساتذة ←
              </Link>
            </div>

            {cls.professors.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border py-6 px-4 text-center text-xs text-muted-foreground">
                لم يتم إسناد أساتذة لهذا القسم بعد.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {cls.professors.map((prof) => {
                  const isHead = cls.headTeacher?.id === prof.id;
                  return (
                    <div
                      key={prof.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                          {getInitials(prof.fullName)}
                        </span>
                        <span className="font-semibold text-foreground truncate">
                          {prof.fullName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isHead && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[10px] font-semibold">
                            رئيسي
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-mono font-medium">
                          {prof.subjectCode}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Read-only Break Slots Summary Card */}
        <section className="lg:col-span-5 bg-card rounded-2xl border border-border shadow-xs p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-700 shrink-0">
                <CalendarClock className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">ملخص فترات الراحة</h3>
                <p className="text-[11px] text-muted-foreground">
                  الحصص الأسبوعية المتاحة لأنشطة التوجيه
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBreakDialogOpen(true)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100/70 transition-colors gap-1.5 shadow-xs"
            >
              <Coffee className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              <span>فترات الراحة ({cls.breakSlots.length})</span>
            </button>
          </div>

          {cls.breakSlots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-8 px-4 text-center space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                لم تُحدد فترات راحة أسبوعية لهذا القسم بعد.
              </p>
              <p className="text-[11px] text-muted-foreground">
                اضغط على زر «فترات الراحة» لتحديد الحصص الشاغرة.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/70 rounded-xl border border-border overflow-hidden">
              {SCHOOL_DAYS.map(({ day, label }) => {
                const slots = breakSlotsByDay.get(day) ?? [];
                return (
                  <div
                    key={day}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-background text-xs"
                  >
                    <span className="font-semibold text-foreground shrink-0 w-16">{label}</span>
                    {slots.length === 0 ? (
                      <span className="text-[11px] text-muted-foreground">—</span>
                    ) : (
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {slots.map((slot) => (
                          <span
                            key={`${slot.day}-${slot.period}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[11px] font-semibold text-amber-900 tabular-nums"
                          >
                            <span>ح{slot.period}</span>
                            <span className="text-amber-700/75 font-normal">
                              {PERIOD_TIMES[slot.period].start}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ClassBreakSlotsDialog
        open={breakDialogOpen}
        onOpenChange={setBreakDialogOpen}
        classId={cls.id}
        classCode={cls.code}
        initialBreakSlots={cls.breakSlots}
        onSuccess={(updated) => {
          setCls(updated);
          setMsg({ type: 'ok', text: 'تم حفظ فترات الراحة الأسبوعية للقسم بنجاح.' });
        }}
      />

      <ClassHeadTeacherDialog
        open={headTeacherDialogOpen}
        onOpenChange={setHeadTeacherDialogOpen}
        classId={cls.id}
        classCode={cls.code}
        currentHeadTeacher={cls.headTeacher}
        classProfessorIds={cls.professors.map((p) => p.id)}
        onSuccess={(updated) => {
          setCls(updated);
          setMsg({
            type: 'ok',
            text: updated.headTeacher
              ? `تم تعيين ${updated.headTeacher.fullName} أستاذًا رئيسيًا للقسم.`
              : 'تم إلغاء تعيين الأستاذ الرئيسي للقسم.',
          });
        }}
      />

      <ClassSpecialtyDialog
        open={specialtyDialogOpen}
        onOpenChange={setSpecialtyDialogOpen}
        classId={cls.id}
        classCode={cls.code}
        currentSpecialtyId={cls.specialtyId}
        onSuccess={(updated) => {
          setCls(updated);
          setMsg({
            type: 'ok',
            text: updated.specialtyNameAr
              ? `تم تحديد تخصص القسم: ${updated.specialtyNameAr}.`
              : 'تم إلغاء تخصص القسم.',
          });
        }}
      />

      <ClassPresidentDialog
        open={presidentDialogOpen}
        onOpenChange={setPresidentDialogOpen}
        classId={cls.id}
        classCode={cls.code}
        currentPresident={cls.presidentStudent}
        onSuccess={(updated) => {
          setCls(updated);
          setMsg({
            type: 'ok',
            text: updated.presidentStudent
              ? `تم تعيين ${updated.presidentStudent.fullName} مندوبًا للقسم.`
              : 'تم إلغاء تعيين مندوب القسم.',
          });
        }}
      />
    </div>
  );
}
