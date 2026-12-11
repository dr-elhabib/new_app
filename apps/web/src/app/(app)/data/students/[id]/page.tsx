'use client';

import { type ReactNode, use, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  Award,
  Briefcase,
  Calendar,
  Check,
  Copy,
  GraduationCap,
  HeartPulse,
  Home,
  Mail,
  Pencil,
  Phone,
  ShieldAlert,
  User,
  UserX,
} from 'lucide-react';
import {
  type ClassRow,
  type InterviewView,
  type StudentDetail,
  formatClassCodeAr,
  formatLevelAr,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/OdooSheet';
import { Chatter, type ChatterActivity } from '@/components/odoo/Chatter';
import { type ScheduledActivityPayload } from '@/components/odoo/ActivitySchedulerDialog';
import {
  OdooImageUploader,
  OdooStatButton,
  OdooStatusbar,
} from '@/components/odoo/inputs';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { StudentFormDialog } from '@/components/students/StudentFormDialog';
import { classesService } from '@/services/classes.service';
import { interviewsService } from '@/services/interviews.service';
import { studentsService } from '@/services/students.service';

function formatSchoolingSystemAr(system?: string | null): string {
  if (system === 'HALF_BOARD') return 'نصف داخلي';
  if (system === 'BOARDING') return 'داخلي';
  return 'خارجي';
}

function formatOrphanStatusAr(student: StudentDetail): string {
  if (student.isFatherOrphan && student.isMotherOrphan) return 'يتيم الأبوين';
  if (student.isFatherOrphan) return 'يتيم الأب';
  if (student.isMotherOrphan) return 'يتيم الأم';
  if (student.isOrphan) return 'يتيم';
  return 'غير يتيم';
}

function computeAgeYears(birthDate?: string | null): number | null {
  if (!birthDate) return null;
  const parsed = new Date(birthDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const m = today.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 && age < 120 ? age : null;
}

function formatBirthDateDisplay(birthDate?: string | null): string {
  if (!birthDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthDate);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return birthDate;
}

function InfoTile({
  label,
  value,
  icon,
  dir,
  copyValue,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  dir?: 'ltr' | 'rtl';
  copyValue?: string | null;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!copyValue || typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard.writeText(copyValue);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="group flex h-full flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 transition-colors hover:border-slate-300 dark:border-border/80 dark:bg-card/80">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          {icon}
          <span>{label}</span>
        </span>
        {copyValue && (
          <button
            type="button"
            onClick={handleCopy}
            title="نسخ"
            aria-label={`نسخ ${label}`}
            className="rounded-md p-1 text-muted-foreground/70 opacity-70 transition-colors hover:bg-muted hover:text-foreground group-hover:opacity-100"
          >
            {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
          </button>
        )}
      </div>
      <div className="mt-1.5 text-[13px] sm:text-sm font-bold text-foreground break-words" dir={dir}>
        {value}
      </div>
    </div>
  );
}

export default function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams =
    params && typeof (params as unknown as Promise<{ id: string }>).then === 'function'
      ? use(params)
      : (params as unknown as { id: string });
  const studentId = Number(resolvedParams?.id);

  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [interviews, setInterviews] = useState<InterviewView[]>([]);
  const [scheduledActivities, setScheduledActivities] = useState<ChatterActivity[]>([]);

  // Feedback messages
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Sync avatar from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && studentId) {
      try {
        const saved = localStorage.getItem(`student_avatar_${studentId}`);
        if (saved) setAvatarUrl(saved);
        else setAvatarUrl(null);
      } catch {
        // ignore storage errors
      }
    }
  }, [studentId]);

  const handleAvatarChange = (dataUrl: string) => {
    setAvatarUrl(dataUrl);
    if (typeof window !== 'undefined' && studentId) {
      try {
        localStorage.setItem(`student_avatar_${studentId}`, dataUrl);
      } catch {
        // ignore storage errors
      }
    }
  };

  const handleAvatarDelete = () => {
    setAvatarUrl(null);
    if (typeof window !== 'undefined' && studentId) {
      try {
        localStorage.removeItem(`student_avatar_${studentId}`);
      } catch {
        // ignore storage errors
      }
    }
  };

  // Change class modal
  const [changeClassModalOpen, setChangeClassModalOpen] = useState(false);
  const [targetClassId, setTargetClassId] = useState<number | ''>('');
  const [changingClass, setChangingClass] = useState(false);

  // Remove modal
  const [removeModalOpen, setRemoveModalOpen] = useState(false);
  const [removeKind, setRemoveKind] = useState<'TRANSFERRED' | 'REMOVED'>('TRANSFERRED');
  const [leftOn, setLeftOn] = useState(new Date().toISOString().slice(0, 10));
  const [removing, setRemoving] = useState(false);

  // Restore action
  const [restoring, setRestoring] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  // Load student, classes & interviews
  const loadData = () => {
    setLoading(true);
    Promise.all([
      studentsService.getById(studentId),
      classesService.list().catch((): ClassRow[] => []),
      interviewsService
        .list({ studentId, limit: 100 })
        .then((res) => res.items)
        .catch((): InterviewView[] => []),
    ])
      .then(([stdData, clsData, intData]) => {
        setStudent(stdData);
        setClassesList(clsData);
        setInterviews(intData);
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل بيانات التلميذ',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [studentId]);

  // Change class
  const handleChangeClass = async () => {
    if (!targetClassId) return;
    setChangingClass(true);
    setMsg(null);
    try {
      await studentsService.changeClass(studentId, { classId: Number(targetClassId) });
      setChangeClassModalOpen(false);
      setMsg({ type: 'ok', text: 'تم تغيير القسم بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تغيير القسم.',
      });
    } finally {
      setChangingClass(false);
    }
  };

  // Remove student
  const handleRemove = async () => {
    setRemoving(true);
    setMsg(null);
    try {
      await studentsService.remove(studentId, { kind: removeKind, leftOn });
      setRemoveModalOpen(false);
      setMsg({
        type: 'ok',
        text: removeKind === 'TRANSFERRED' ? 'تم تسجيل تحويل التلميذ.' : 'تم شطب التلميذ.',
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث حالة التلميذ.',
      });
    } finally {
      setRemoving(false);
    }
  };

  // Restore student
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const handleRestore = async () => {
    setRestoring(true);
    setMsg(null);
    try {
      await studentsService.restore(studentId);
      setMsg({ type: 'ok', text: 'تم إعادة إدماج التلميذ بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إعادة الإدماج.',
      });
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <span className="sr-only">جاري تحميل بيانات التلميذ…</span>
        <div className="flex items-center justify-between rounded-xl border border-border bg-card p-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
        <div className="flex flex-col gap-4 lg:flex-row items-start">
          <div className="flex-1 w-full rounded-2xl border border-border bg-card p-6 space-y-6">
            <div className="flex items-center gap-4 border-b border-border pb-4">
              <Skeleton className="h-16 w-16 rounded-xl shrink-0" />
              <div className="space-y-2 flex-1">
                <Skeleton className="h-6 w-52" />
                <Skeleton className="h-4 w-72" />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-18 rounded-xl" />
              ))}
            </div>
          </div>
          <Skeleton className="w-full lg:w-80 h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-muted-foreground">التلميذ غير موجود أو لا تملك صلاحية الوصول إليه.</p>
        <Link href="/data/students" className="text-primary hover:underline text-sm font-medium">
          ← العودة لقائمة التلاميذ
        </Link>
      </div>
    );
  }

  const chatterActivities: ChatterActivity[] = [
    ...scheduledActivities,
    ...interviews.map((item) => ({
      id: String(item.id),
      author: 'المستشار',
      date: item.conductedAt ?? item.scheduledAt ?? item.createdAt,
      title: `مقابلة رقم ${item.formattedNumber ?? item.number}`,
      content: item.notes?.trim() || item.diagnosisSnapshot?.titleAr || 'مقابلة إرشادية',
      href: `/casework/interviews/${item.id}`,
      type: 'interview' as const,
    })),
  ];

  const handleAddScheduledActivity = (act: ScheduledActivityPayload) => {
    const newAct: ChatterActivity = {
      id: `sched-${Date.now()}`,
      author: 'المستشار',
      date: act.dueDate,
      title: act.typeLabel,
      content: act.note || act.typeLabel,
      type: 'activity',
    };
    setScheduledActivities((prev) => [newAct, ...prev]);
    setMsg({ type: 'ok', text: `تمت جدولة ${act.typeLabel} بنجاح بتاريخ ${act.dueDate}.` });
  };

  return (
    <div className="space-y-4">
      {/* 1. ControlPanel Header */}
      <ControlPanel
        breadcrumbs={[
          { label: 'تسجيل بيانات', href: '/data/students' },
          { label: 'التلاميذ', href: '/data/students' },
          { label: student.fullName },
        ]}
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setTargetClassId(student.classId || '');
                setChangeClassModalOpen(true);
              }}
              className="h-9 gap-1.5 rounded-lg text-xs font-medium"
            >
              <ArrowLeftRight className="size-3.5 text-muted-foreground" />
              <span>تغيير القسم</span>
            </Button>

            {student.status === 'ACTIVE' ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRemoveModalOpen(true)}
                className="h-9 gap-1.5 rounded-lg border-rose-200 bg-rose-50/40 text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <UserX className="size-3.5" />
                <span>شطب / تحويل</span>
              </Button>
            ) : (
              <Button
                size="sm"
                disabled={restoring}
                onClick={() => setRestoreConfirmOpen(true)}
                className="h-9 rounded-lg bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {restoring ? 'جاري الإدماج…' : 'إعادة إدماج'}
              </Button>
            )}
          </div>
        }
        primaryAction={{
          label: 'تعديل',
          icon: <Pencil className="size-3.5" />,
          onClick: () => {
            setEditDialogOpen(true);
          },
        }}
      />

      {/* Alert banner */}
      {msg && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="font-bold text-sm px-1">
            ×
          </button>
        </div>
      )}

      {/* Main Layout: OdooSheet Document on Right, Chatter on Left (RTL) */}
      <div className="flex flex-col gap-4 lg:flex-row items-start">
        <div className="flex-1 w-full min-w-0">
          <OdooSheet
            ribbon={
              student.status === 'REMOVED'
                ? { text: 'مشطوب', variant: 'danger' }
                : student.status === 'TRANSFERRED'
                  ? { text: 'محول', variant: 'info' }
                  : student.repeating
                    ? { text: 'معيد', variant: 'warning' }
                    : undefined
            }
            statusBadge={
              <OdooStatusbar
                aria-label="حالة التلميذ"
                stages={[
                  { value: 'ACTIVE', label: 'نشط', tone: 'success' },
                  { value: 'TRANSFERRED', label: 'محول', tone: 'info' },
                  { value: 'REMOVED', label: 'مشطوب', tone: 'danger' },
                ]}
                currentValue={student.status}
                readOnly
              />
            }
            smartButtonsLayout="grid"
            headerActions={
              <div className="flex items-center gap-3.5 min-w-0">
                <OdooImageUploader
                  src={avatarUrl}
                  alt={student.fullName}
                  size={56}
                  onChange={handleAvatarChange}
                  onDelete={handleAvatarDelete}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg sm:text-xl font-bold text-foreground truncate">
                      {student.fullName}
                    </h1>
                    <span className="rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                      #{student.id}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    {student.classCode ? formatClassCodeAr(student.classCode) : 'غير مسجل بقسم'}
                    {' • '}
                    {formatSchoolingSystemAr(student.schoolingSystem)}
                  </p>
                </div>
              </div>
            }
            stats={
              <OdooStatButton
                icon={Calendar}
                count={interviews.length}
                label="مقابلات إرشادية"
                href={`/casework/interviews?studentId=${studentId}`}
              />
            }
            smartButtons={[
              {
                id: 'grades',
                icon: GraduationCap,
                value: student.classCode ? formatClassCodeAr(student.classCode) : 'القسم',
                label: 'مصفوفة النقاط',
                href: student.classId ? `/data/grades?classId=${student.classId}` : '/data/grades',
              },
              {
                id: 'cards',
                icon: Award,
                value: 'البطاقة الفنية',
                label: 'التوجيه والإرشاد',
                href: `/casework/cards?studentId=${studentId}`,
              },
              {
                id: 'review-cards',
                icon: Calendar,
                value: 'بطاقة المراجعة',
                label: 'المراجعة الأسبوعية',
                href: `/orientation/review-cards?studentId=${studentId}`,
              },
            ]}
            tabs={[
              {
                id: 'general',
                label: 'المعلومات العامة والمدنية',
                content: (
                  <div className="space-y-5">
                    <OdooGroup title="المعلومات المدنية والتمدرس">
                      <div className="col-span-full grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
                        <InfoTile label="اللقب" value={student.lastName || '—'} />
                        <InfoTile label="الاسم" value={student.firstName || '—'} />
                        <InfoTile
                          label="القسم الحالي"
                          value={student.classCode ? formatClassCodeAr(student.classCode) : 'غير مسجل بقسم'}
                        />
                        <InfoTile
                          label="تاريخ الميلاد"
                          value={
                            <div className="flex items-center justify-between gap-1.5">
                              <span dir="ltr" className="tabular-nums whitespace-nowrap">
                                {formatBirthDateDisplay(student.birthDate)}
                              </span>
                              {computeAgeYears(student.birthDate) !== null && (
                                <span className="shrink-0 whitespace-nowrap rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground dark:border-border dark:bg-muted">
                                  {computeAgeYears(student.birthDate)} سنة
                                </span>
                              )}
                            </div>
                          }
                        />
                        <InfoTile label="مكان الازدياد" value={student.placeOfBirth || '—'} />
                        <InfoTile label="الجنس" value={student.sex === 'M' ? 'ذكر' : 'أنثى'} />
                        <InfoTile label="صفة التلميذ" value={student.repeating ? 'معيد' : 'جديد'} />
                        <InfoTile
                          label="نظام التمدرس"
                          value={formatSchoolingSystemAr(student.schoolingSystem)}
                        />
                      </div>
                    </OdooGroup>

                    <OdooSeparator />

                    {student.leftOn && (
                      <div className="p-3 bg-amber-50 rounded-xl text-xs text-amber-800 border border-amber-200">
                        تاريخ المغادرة / التحويل: <span className="font-semibold">{student.leftOn}</span>
                      </div>
                    )}
                  </div>
                ),
              },
              {
                id: 'social',
                label: 'البيانات العائلية والاجتماعية',
                content: (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-foreground">
                        معلومات الولي والوضعية الاجتماعية
                      </h3>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditDialogOpen(true)}
                        className="h-8 gap-1.5 rounded-lg text-xs font-medium"
                      >
                        <Pencil className="size-3.5 text-muted-foreground" />
                        <span>تحديث البيانات العائلية</span>
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3">
                        <div className="flex items-center gap-2 border-b border-border/60 pb-2.5 text-xs font-bold text-foreground">
                          <User className="size-4 text-muted-foreground" />
                          <span>معلومات الولي الشرعي</span>
                        </div>
                        <dl className="space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-muted-foreground">اسم الولي</dt>
                            <dd className="font-bold text-foreground">{student.tutorName || '—'}</dd>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-muted-foreground flex items-center gap-1">
                              <Phone className="size-3" />
                              <span>رقم الهاتف</span>
                            </dt>
                            <dd className="font-bold text-foreground tabular-nums" dir="ltr">
                              {student.tutorPhone ? (
                                <a href={`tel:${student.tutorPhone}`} className="hover:underline">
                                  {student.tutorPhone}
                                </a>
                              ) : (
                                '—'
                              )}
                            </dd>
                          </div>
                          {student.tutorEmail && (
                            <div className="flex items-center justify-between gap-3">
                              <dt className="text-muted-foreground flex items-center gap-1">
                                <Mail className="size-3" />
                                <span>البريد الإلكتروني</span>
                              </dt>
                              <dd className="font-bold text-foreground truncate" dir="ltr">
                                <a href={`mailto:${student.tutorEmail}`} className="hover:underline">
                                  {student.tutorEmail}
                                </a>
                              </dd>
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-muted-foreground flex items-center gap-1">
                              <Briefcase className="size-3" />
                              <span>مهنة الأب</span>
                            </dt>
                            <dd className="font-bold text-foreground">{student.fatherProfession || '—'}</dd>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-muted-foreground flex items-center gap-1">
                              <Briefcase className="size-3" />
                              <span>مهنة الأم</span>
                            </dt>
                            <dd className="font-bold text-foreground">{student.motherProfession || '—'}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3">
                        <div className="flex items-center gap-2 border-b border-border/60 pb-2.5 text-xs font-bold text-foreground">
                          <Home className="size-4 text-muted-foreground" />
                          <span>الوضعية الاجتماعية</span>
                        </div>
                        <dl className="space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-muted-foreground">صفة اليتم</dt>
                            <dd className="font-bold text-foreground">{formatOrphanStatusAr(student)}</dd>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-muted-foreground">الحالة الاجتماعية</dt>
                            <dd className="font-bold">
                              {student.isNeedy ? (
                                <span className="inline-block px-2 py-0.5 rounded-md text-xs bg-amber-50 text-amber-700 font-semibold border border-amber-200/80">
                                  فئة معوزة
                                </span>
                              ) : (
                                <span className="text-foreground">عادية</span>
                              )}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                id: 'academic',
                label: 'المسار الدراسي والتسجيلات',
                content: (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-foreground">
                      السجل الأكاديمي والتسجيلات السنوية
                    </h3>
                    {student.enrollments && student.enrollments.length > 0 ? (
                      <div className="relative ps-6 space-y-3 before:absolute before:inset-y-3 before:start-2.5 before:w-px before:bg-border">
                        {student.enrollments.map((enr, idx) => (
                          <div key={enr.id} className="relative">
                            <span
                              className={`absolute -start-[18px] top-5 size-2.5 rounded-full ring-4 ring-card ${
                                idx === 0 ? 'bg-emerald-600' : 'bg-slate-300'
                              }`}
                            />
                            <div className="rounded-xl border border-border/80 bg-card p-4 transition-colors hover:border-border">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-foreground tabular-nums">
                                    {enr.yearName}
                                  </span>
                                  {idx === 0 && (
                                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                      الموسم الحالي
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  {enr.isClassLeader && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                                      <Award className="size-3" />
                                      <span>مسؤول (دال)</span>
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                      enr.repeating
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                    }`}
                                  >
                                    {enr.repeating ? 'معيد' : 'جديد'}
                                  </span>
                                </div>
                              </div>
                              <div className="mt-1.5 text-sm font-bold text-foreground">
                                {formatClassCodeAr(enr.classCode)}
                              </div>
                              <div className="mt-1 text-xs text-muted-foreground">
                                صفة التلميذ: {enr.repeating ? 'معيد' : 'جديد'} • نظام التمدرس:{' '}
                                {formatSchoolingSystemAr(enr.schoolingSystem)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                        لا توجد تسجيلات سابقة لهذا التلميذ
                      </div>
                    )}
                  </div>
                ),
              },
              {
                id: 'guidance',
                label: 'المتابعة النفسية والتربوية',
                content: (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-foreground">
                      الملف الصحي والتوجيه التربوي
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="rounded-xl border border-border/80 bg-card p-4 space-y-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                          <HeartPulse
                            className={`size-3.5 ${
                              student.hasChronicDisease ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                          />
                          <span>الحالة الصحية</span>
                        </div>
                        {student.hasChronicDisease ? (
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-rose-700">يعاني من مرض مزمن</p>
                            {student.healthNotes?.trim() && (
                              <p className="text-xs text-muted-foreground">{student.healthNotes}</p>
                            )}
                          </div>
                        ) : (
                          <p className="text-sm font-bold text-foreground">
                            {student.healthNotes?.trim() || 'سليم — لا توجد أمراض مزمنة'}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl border border-border/80 bg-card p-4 space-y-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                          <ShieldAlert className="size-3.5 text-amber-600" />
                          <span>الاحتياجات الخاصة</span>
                        </div>
                        <p className="text-sm font-bold text-foreground">
                          {student.specialNeeds?.trim() || 'لا توجد احتياجات خاصة مسجلة'}
                        </p>
                      </div>

                      <div className="rounded-xl border border-border/80 bg-card p-4 space-y-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                          <User className="size-3.5 text-sky-600" />
                          <span>الوضعية العائلية</span>
                        </div>
                        <p className="text-sm font-bold text-foreground">
                          {formatOrphanStatusAr(student)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {student.isNeedy ? 'فئة معوزة' : 'وضعية اجتماعية عادية'}
                        </p>
                      </div>
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </div>

        {/* 2. Side Chatter Timeline */}
        <Chatter
          activities={chatterActivities}
          onLogNote={() => {
            setMsg({ type: 'ok', text: 'تم تسجيل جلسة المتابعة بنجاح في السجل.' });
          }}
          onAddScheduledActivity={handleAddScheduledActivity}
        />
      </div>

      {/* Change Class Modal */}
      <Dialog open={changeClassModalOpen} onOpenChange={setChangeClassModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>تغيير قسم التلميذ</DialogTitle>
            <DialogDescription>نقل التلميذ إلى قسم آخر داخل المؤسسة.</DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <label htmlFor="target-class-select" className="block text-xs font-semibold text-foreground">
              القسم الجديد <span className="text-destructive">*</span>
            </label>
            <select
              id="target-class-select"
              value={targetClassId}
              onChange={(e) => setTargetClassId(Number(e.target.value))}
              className="w-full text-sm rounded-xl border border-input bg-background p-2.5 text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none shadow-xs"
            >
              <option value="">اختر القسم الجديد…</option>
              {classesList.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {formatClassCodeAr(cls.code)} ({formatLevelAr(cls.level)})
                </option>
              ))}
            </select>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setChangeClassModalOpen(false)}
              disabled={changingClass}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleChangeClass}
              disabled={changingClass || !targetClassId}
            >
              {changingClass ? 'جاري النقل…' : 'تأكيد النقل'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove / Transfer Modal */}
      <Dialog open={removeModalOpen} onOpenChange={setRemoveModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>تسجيل مغادرة أو شطب التلميذ</DialogTitle>
            <DialogDescription>
              تسجيل انتقال التلميذ إلى مؤسسة أخرى أو شطبه من السجلات.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-foreground">نوع العملية</label>
              <div className="flex flex-col sm:flex-row gap-3 bg-muted/20 p-3 rounded-xl border border-border">
                <label className="flex items-center gap-2 cursor-pointer text-foreground">
                  <input
                    type="radio"
                    name="removeKind"
                    checked={removeKind === 'TRANSFERRED'}
                    onChange={() => setRemoveKind('TRANSFERRED')}
                  />
                  <span>تحويل إلى مؤسسة أخرى</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-foreground">
                  <input
                    type="radio"
                    name="removeKind"
                    checked={removeKind === 'REMOVED'}
                    onChange={() => setRemoveKind('REMOVED')}
                  />
                  <span>شطب نهائي من المؤسسة</span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="remove-left-on" className="block text-xs font-semibold text-foreground">
                تاريخ العملية
              </label>
              <input
                id="remove-left-on"
                type="date"
                value={leftOn}
                onChange={(e) => setLeftOn(e.target.value)}
                className="w-full text-xs rounded-xl border border-input bg-background p-2.5 text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none shadow-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRemoveModalOpen(false)}
              disabled={removing}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleRemove}
              disabled={removing}
            >
              {removing ? 'جاري الحفظ…' : 'تأكيد العملية'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StudentFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        mode="edit"
        initialData={student}
        classes={classesList}
        onSuccess={loadData}
      />

      <OdooConfirmDialog
        open={restoreConfirmOpen}
        onOpenChange={setRestoreConfirmOpen}
        variant="primary"
        title="إعادة إدماج التلميذ"
        description={`هل أنت متأكد من رغبتك في إعادة إدماج التلميذ "${student.fullName}"؟`}
        confirmLabel="تأكيد الإدماج"
        onConfirm={handleRestore}
      />
    </div>
  );
}
