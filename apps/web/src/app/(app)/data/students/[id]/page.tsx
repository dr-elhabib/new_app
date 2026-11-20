'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Calendar, GraduationCap } from 'lucide-react';
import { type ClassRow, type StudentDetail, type UpdateStudentInput, formatClassCodeAr, formatLevelAr } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/OdooSheet';
import { Chatter, type ChatterActivity } from '@/components/odoo/Chatter';
import { type ScheduledActivityPayload } from '@/components/odoo/ActivitySchedulerDialog';
import {
  OdooBooleanToggle,
  OdooImageUploader,
  OdooMany2ManyTags,
  OdooStatButton,
  OdooStatusbar,
  type TagItem,
} from '@/components/odoo/inputs';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { StudentFormDialog } from '@/components/students/StudentFormDialog';
import { apiFetch } from '@/lib/api';

function parseTags(str?: string | null): TagItem[] {
  if (!str) return [];
  return str
    .split(/[,،]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((label, idx) => ({
      id: `${label}-${idx}`,
      label,
    }));
}

function stringifyTags(tags: TagItem[]): string {
  return tags.map((t) => t.label.trim()).filter(Boolean).join('، ');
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
  const [interviews, setInterviews] = useState<Array<{ id: number; date: string; title: string; summary?: string }>>([]);
  const [scheduledActivities, setScheduledActivities] = useState<ChatterActivity[]>([]);

  // Feedback messages
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Sensitive data form state
  const [specialNeedsTags, setSpecialNeedsTags] = useState<TagItem[]>([]);
  const [healthNotesTags, setHealthNotesTags] = useState<TagItem[]>([]);
  const [isOrphan, setIsOrphan] = useState<boolean | null>(null);
  const [savingSensitive, setSavingSensitive] = useState(false);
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
      apiFetch<StudentDetail>(`/students/${studentId}`),
      apiFetch<ClassRow[]>('/classes').catch(() => []),
      apiFetch<{ items?: Array<{ id: number; date: string; title: string; summary?: string }>; total?: number } | Array<{ id: number; date: string; title: string; summary?: string }>>(`/interviews?studentId=${studentId}&limit=100`)
        .then((res) => (Array.isArray(res) ? res : res?.items ?? []))
        .catch(() => []),
    ])
      .then(([stdData, clsData, intData]) => {
        setStudent(stdData);
        setClassesList(Array.isArray(clsData) ? clsData : []);
        setInterviews(Array.isArray(intData) ? intData : []);
        setSpecialNeedsTags(parseTags(stdData.specialNeeds));
        setHealthNotesTags(parseTags(stdData.healthNotes));
        setIsOrphan(stdData.isOrphan);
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

  // Save sensitive data
  const handleSaveSensitive = async () => {
    setSavingSensitive(true);
    setMsg(null);
    try {
      const payload: UpdateStudentInput = {
        specialNeeds: stringifyTags(specialNeedsTags) || null,
        healthNotes: stringifyTags(healthNotesTags) || null,
        isOrphan,
      };
      const updated = await apiFetch<StudentDetail>(`/students/${studentId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setStudent(updated);
      setSpecialNeedsTags(parseTags(updated.specialNeeds));
      setHealthNotesTags(parseTags(updated.healthNotes));
      setIsOrphan(updated.isOrphan);
      setMsg({ type: 'ok', text: 'تم حفظ البيانات الحساسة بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ البيانات الحساسة.',
      });
    } finally {
      setSavingSensitive(false);
    }
  };

  // Change class
  const handleChangeClass = async () => {
    if (!targetClassId) return;
    setChangingClass(true);
    setMsg(null);
    try {
      await apiFetch(`/students/${studentId}/change-class`, {
        method: 'POST',
        body: JSON.stringify({ classId: Number(targetClassId) }),
      });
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
      await apiFetch(`/students/${studentId}/remove`, {
        method: 'POST',
        body: JSON.stringify({ kind: removeKind, leftOn }),
      });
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
  const handleRestore = async () => {
    setRestoring(true);
    setMsg(null);
    try {
      await apiFetch(`/students/${studentId}/restore`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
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
      <div className="py-12 text-center text-muted-foreground text-sm">جاري تحميل بيانات التلميذ…</div>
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
    ...(Array.isArray(interviews) ? interviews : []).map((item) => ({
      id: String(item.id),
      author: 'المستشار',
      date: item.date,
      content: `${item.title}${item.summary ? ` — ${item.summary}` : ''}`,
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
        primaryAction={{
          label: 'تعديل البيانات',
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
                stages={[
                  { value: 'ACTIVE', label: 'نشط' },
                  { value: 'TRANSFERRED', label: 'محول' },
                  { value: 'REMOVED', label: 'مشطوب' },
                ]}
                currentValue={student.status}
                readOnly
              />
            }
            headerActions={
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTargetClassId(student.classId || '');
                    setChangeClassModalOpen(true);
                  }}
                  className="h-7 text-xs"
                >
                  تغيير القسم
                </Button>

                {student.status === 'ACTIVE' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setRemoveModalOpen(true)}
                    className="h-7 text-xs text-destructive hover:bg-destructive/10"
                  >
                    شطب / تحويل
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={restoring}
                    onClick={handleRestore}
                    className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {restoring ? 'جاري الإدماج…' : 'إعادة إدماج'}
                  </Button>
                )}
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
                id: 'cards',
                icon: Award,
                value: 'البطاقة الفنية',
                label: 'التوجيه والإرشاد',
                href: `/casework/cards?studentId=${studentId}`,
              },
              {
                id: 'grades',
                icon: GraduationCap,
                value: student.classCode ? formatClassCodeAr(student.classCode) : 'القسم',
                label: 'مصفوفة النقاط',
                href: student.classId ? `/data/grades?classId=${student.classId}` : '/data/grades',
              },
            ]}
            tabs={[
              {
                id: 'general',
                label: 'المعلومات العامة والمدنية',
                content: (
                  <div className="space-y-6">
                    <div className="flex items-center gap-4 border-b pb-4">
                      <OdooImageUploader
                        src={avatarUrl}
                        alt={student.fullName}
                        size={64}
                        onChange={handleAvatarChange}
                        onDelete={handleAvatarDelete}
                      />
                      <div className="flex-1 min-w-0">
                        <h1 className="text-xl font-bold text-foreground">{student.fullName}</h1>
                      </div>
                    </div>

                    <OdooGroup title="المعلومات المدنية">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">اللقب</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.lastName || '—'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">الاسم</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.firstName || '—'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">القسم الحالي</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.classCode ? formatClassCodeAr(student.classCode) : 'غير مسجل بقسم'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">تاريخ الميلاد</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.birthDate}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">مكان الازدياد</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.placeOfBirth || '—'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">الجنس</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.sex === 'M' ? 'ذكر' : 'أنثى'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">صفة التلميذ</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.repeating ? 'معيد' : 'جديد'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">نظام التمدرس</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.schoolingSystem === 'HALF_BOARD'
                              ? 'نصف داخلي'
                              : student.schoolingSystem === 'BOARDING'
                                ? 'داخلي'
                                : 'خارجي'}
                          </span>
                        </div>
                      </div>
                    </OdooGroup>

                    <OdooSeparator />

                    {student.leftOn && (
                      <div className="p-3 bg-amber-50 rounded-lg text-xs text-amber-800 border border-amber-200">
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
                  <div className="space-y-6">
                    <OdooGroup title="معلومات الولي والتواصل">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">اسم الولي الكامل</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.tutorName || '—'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">هاتف الولي</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block" dir="ltr">
                            {student.tutorPhone || '—'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">البريد الإلكتروني للولي</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.tutorEmail || '—'}
                          </span>
                        </div>
                      </div>
                    </OdooGroup>

                    <OdooGroup title="المهن والوضعية العائلية والاجتماعية">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">مهنة الأب</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.fatherProfession || '—'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">مهنة الأم</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.motherProfession || '—'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">صفة اليتم</span>
                          <span className="text-sm font-bold text-foreground mt-0.5 block">
                            {student.isFatherOrphan && student.isMotherOrphan
                              ? 'يتيم الأبوين'
                              : student.isFatherOrphan
                                ? 'يتيم الأب'
                                : student.isMotherOrphan
                                  ? 'يتيم الأم'
                                  : student.isOrphan
                                    ? 'يتيم'
                                    : 'غير يتيم'}
                          </span>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-3">
                          <span className="text-muted-foreground block text-[11px]">الحالة الاجتماعية</span>
                          <span className="text-sm font-bold mt-0.5 block">
                            {student.isNeedy ? (
                              <span className="inline-block px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-700 font-semibold">
                                فئة معوزة
                              </span>
                            ) : (
                              <span className="text-foreground">عادية</span>
                            )}
                          </span>
                        </div>
                      </div>
                    </OdooGroup>
                  </div>
                ),
              },
              {
                id: 'academic',
                label: 'المسار الدراسي والتسجيلات',
                content: (
                  <div className="space-y-3">
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-muted/50 text-muted-foreground border-b border-border">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">السنة الدراسية</th>
                            <th className="py-2.5 px-4 font-semibold">القسم</th>
                            <th className="py-2.5 px-4 font-semibold">الصفة</th>
                            <th className="py-2.5 px-4 font-semibold">نظام التمدرس</th>
                            <th className="py-2.5 px-4 font-semibold">المسؤولية</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {student.enrollments && student.enrollments.length > 0 ? (
                            student.enrollments.map((enr) => (
                              <tr key={enr.id} className="hover:bg-muted/20">
                                <td className="py-2.5 px-4 font-medium text-foreground">{enr.yearName}</td>
                                <td className="py-2.5 px-4 font-mono">{enr.classCode}</td>
                                <td className="py-2.5 px-4">{enr.repeating ? 'معيد' : 'جديد'}</td>
                                <td className="py-2.5 px-4">
                                  {enr.schoolingSystem === 'HALF_BOARD'
                                    ? 'نصف داخلي'
                                    : enr.schoolingSystem === 'BOARDING'
                                      ? 'داخلي'
                                      : 'خارجي'}
                                </td>
                                <td className="py-2.5 px-4">
                                  {enr.isClassLeader ? (
                                    <span className="text-primary font-medium">مسؤول (دال)</span>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={5} className="py-4 text-center text-muted-foreground">
                                لا توجد تسجيلات سابقة
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ),
              },
              {
                id: 'guidance',
                label: 'المتابعة النفسية والتربوية',
                content: (
                  <div className="space-y-4 max-w-xl">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-foreground">
                        احتياجات خاصة / إعاقة
                      </label>
                      <OdooMany2ManyTags
                        tags={specialNeedsTags}
                        onChange={setSpecialNeedsTags}
                        placeholder="أضف وسماً (مثل: إعاقة بصرية، صعوبة حركة…)"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-foreground">
                        ملاحظات صحية / مرض مزمن
                      </label>
                      <OdooMany2ManyTags
                        tags={healthNotesTags}
                        onChange={setHealthNotesTags}
                        placeholder="أضف وسماً (مثل: ربو، حساسية مفرطة…)"
                      />
                    </div>

                    <div className="pt-2">
                      <OdooBooleanToggle
                        id="student-is-orphan"
                        label="وضعية اليتم (يتيم الأب أو الأم أو كلاهما)"
                        checked={Boolean(isOrphan)}
                        onChange={(val) => setIsOrphan(val)}
                      />
                    </div>

                    <Button
                      size="sm"
                      onClick={handleSaveSensitive}
                      disabled={savingSensitive}
                      className="mt-4 text-xs"
                    >
                      {savingSensitive ? 'جاري الحفظ…' : 'حفظ بيانات المتابعة'}
                    </Button>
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
      {changeClassModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-foreground">تغيير قسم التلميذ</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  نقل التلميذ إلى قسم آخر داخل المؤسسة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChangeClassModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="px-6 py-6 space-y-4 overflow-y-auto flex-1 min-h-0">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-foreground">
                  القسم الجديد <span className="text-destructive">*</span>
                </label>
                <select
                  value={targetClassId}
                  onChange={(e) => setTargetClassId(Number(e.target.value))}
                  className="w-full text-sm rounded-lg border border-input bg-background p-2.5 text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none shadow-xs"
                >
                  <option value="">اختر القسم الجديد…</option>
                  {classesList.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {formatClassCodeAr(cls.code)} ({formatLevelAr(cls.level)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setChangeClassModalOpen(false)}
                disabled={changingClass}
              >
                إلغاء
              </Button>
              <Button
                size="sm"
                onClick={handleChangeClass}
                disabled={changingClass || !targetClassId}
              >
                {changingClass ? 'جاري النقل…' : 'تأكيد النقل'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Remove / Transfer Modal */}
      {removeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-foreground">تسجيل مغادرة أو شطب التلميذ</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  تسجيل انتقال التلميذ إلى مؤسسة أخرى أو شطبه من السجلات.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRemoveModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="px-6 py-6 space-y-4 overflow-y-auto flex-1 min-h-0 text-xs">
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
                <label className="block text-xs font-semibold text-foreground">تاريخ العملية</label>
                <input
                  type="date"
                  value={leftOn}
                  onChange={(e) => setLeftOn(e.target.value)}
                  className="w-full text-xs rounded-lg border border-input bg-background p-2.5 text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none shadow-xs"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRemoveModalOpen(false)}
                disabled={removing}
              >
                إلغاء
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleRemove}
                disabled={removing}
              >
                {removing ? 'جاري الحفظ…' : 'تأكيد العملية'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <StudentFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        mode="edit"
        initialData={student}
        classes={classesList}
        onSuccess={loadData}
      />
    </div>
  );
}
