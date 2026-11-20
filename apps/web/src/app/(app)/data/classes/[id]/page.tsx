'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Coffee,
  RotateCcw,
  Save,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  type ClassDetail,
  type PatchClassInput,
  type SchoolSlot,
  formatClassCodeAr,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { SlotGrid } from '@/components/SlotGrid';
import { apiFetch } from '@/lib/api';

export default function ClassDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams =
    params && typeof (params as unknown as Promise<{ id: string }>).then === 'function'
      ? use(params)
      : (params as unknown as { id: string });
  const classId = Number(resolvedParams?.id);

  const [cls, setCls] = useState<ClassDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [breakSlots, setBreakSlots] = useState<SchoolSlot[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadClass = () => {
    setLoading(true);
    apiFetch<ClassDetail>(`/classes/${classId}`)
      .then((data) => {
        setCls(data);
        setBreakSlots(data.breakSlots || []);
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل بيانات القسم',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadClass();
  }, [classId]);

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const payload: PatchClassInput = {
        breakSlots,
      };
      const updated = await apiFetch<ClassDetail>(`/classes/${classId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setCls(updated);
      setBreakSlots(updated.breakSlots || []);
      setMsg({ type: 'ok', text: 'تم حفظ فترات الراحة الأسبوعية للقسم بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ التعديلات.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-muted-foreground text-sm">جاري تحميل بيانات القسم…</div>
    );
  }

  if (!cls) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-muted-foreground">القسم غير موجود أو تمت أرشفته.</p>
        <Link href="/data/classes" className="text-primary hover:underline text-sm font-medium">
          ← العودة لقائمة الأقسام
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-12">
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
              className="inline-flex h-9 items-center justify-center rounded-xl border border-input bg-background px-3 text-xs font-semibold hover:bg-muted transition-colors shadow-xs"
            >
              عرض تلاميذ القسم ({cls.headcount}) ←
            </Link>
            <Link
              href="/data/classes"
              className="inline-flex h-9 items-center justify-center rounded-xl border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors shadow-xs"
            >
              العودة للأقسام
            </Link>
          </div>
        }
      />

      {/* Status Message */}
      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-2xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="font-bold text-base px-2">
            ×
          </button>
        </div>
      )}

      {/* Card 1: Overview & KPI Stats & Head Teacher */}
      <div className="bg-card rounded-2xl border border-border shadow-xs p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Class Title & Details */}
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold text-foreground">{formatClassCodeAr(cls.code)}</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                {cls.levelNameAr}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-mono font-medium">
                {cls.code}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1.5 font-medium">
              الشعبة: <span className="font-bold text-foreground">{cls.specialtyNameAr || 'عام'}</span>
            </p>
          </div>

          {/* 4 KPI Stat Tiles */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* 1. إجمالي التلاميذ */}
            <div className="border border-border/80 rounded-2xl px-4 py-2.5 bg-background flex items-center justify-between gap-3 min-w-[125px] shadow-xs">
              <div className="w-9 h-9 rounded-xl bg-stone-100 flex items-center justify-center text-stone-600 shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="text-right">
                <span className="text-muted-foreground block text-[11px] font-medium">إجمالي التلاميذ</span>
                <strong className="text-base font-bold text-foreground tabular-nums">{cls.headcount}</strong>
              </div>
            </div>

            {/* 2. ذكور */}
            <div className="border border-blue-200/60 rounded-2xl px-4 py-2.5 bg-blue-50/30 flex items-center justify-between gap-3 min-w-[115px] shadow-xs">
              <div className="w-9 h-9 rounded-xl bg-blue-100/80 flex items-center justify-center text-blue-600 shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="text-right">
                <span className="text-blue-900/70 block text-[11px] font-medium">ذكور</span>
                <strong className="text-base font-bold text-blue-700 tabular-nums">{cls.boys}</strong>
              </div>
            </div>

            {/* 3. إناث */}
            <div className="border border-pink-200/60 rounded-2xl px-4 py-2.5 bg-pink-50/30 flex items-center justify-between gap-3 min-w-[115px] shadow-xs">
              <div className="w-9 h-9 rounded-xl bg-pink-100/80 flex items-center justify-center text-pink-600 shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="text-right">
                <span className="text-pink-900/70 block text-[11px] font-medium">إناث</span>
                <strong className="text-base font-bold text-pink-700 tabular-nums">{cls.girls}</strong>
              </div>
            </div>

            {/* 4. معيدين */}
            <div className="border border-amber-200/60 rounded-2xl px-4 py-2.5 bg-amber-50/30 flex items-center justify-between gap-3 min-w-[115px] shadow-xs">
              <div className="w-9 h-9 rounded-xl bg-amber-100/80 flex items-center justify-center text-amber-600 shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div className="text-right">
                <span className="text-amber-900/70 block text-[11px] font-medium">معيدين</span>
                <strong className="text-base font-bold text-amber-700 tabular-nums">{cls.repeaters}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Head Teacher / Coordinator Section */}
        <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground font-medium">الأستاذ الرئيسي المنسق:</span>
                <span className="font-bold text-foreground text-sm">
                  {cls.headTeacher ? cls.headTeacher.fullName : 'لم يتم تعيين أستاذ رئيسي بعد'}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                يتاح تعيين الأساتذة والمسؤولين عند استيراد قائمة الأساتذة
              </p>
            </div>
          </div>

          <Link
            href="/data/professors"
            className="inline-flex h-9 items-center justify-center rounded-xl border border-input bg-background px-3.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors gap-2 shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5 text-muted-foreground" />
            <span>تعيين / استيراد الأساتذة</span>
          </Link>
        </div>
      </div>

      {/* Card 2: Weekly Break Slots Section */}
      <div className="bg-card rounded-2xl border border-border shadow-xs p-6 space-y-5">
        {/* Header with Title and Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <h3 className="text-lg font-bold text-foreground">فترات الراحة الأسبوعية للقسم</h3>
            <p className="text-xs text-muted-foreground mt-1">
              حدد الحصص التي لا يدرس فيها القسم (فترات فراغ / راحة أسبوعية) لتنظيم أنشطة التوجيه والمقابلات الجماعية.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex h-9 items-center justify-center rounded-xl bg-slate-900 text-white px-4 text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 transition-colors gap-1.5 shadow-sm"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'جاري الحفظ…' : 'حفظ فترات الراحة'}</span>
            </button>

            <button
              type="button"
              onClick={() => setBreakSlots([])}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-input bg-background text-foreground hover:bg-muted px-3 text-xs font-medium transition-colors gap-1.5 shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5 text-muted-foreground" />
              <span>مسح الكل</span>
            </button>

            <div className="inline-flex h-9 items-center rounded-full bg-amber-50 border border-amber-200/80 px-3.5 text-xs font-bold text-amber-800 gap-1.5">
              <Coffee className="w-3.5 h-3.5 text-amber-700" />
              <span>{breakSlots.length} فترات راحة محددة</span>
            </div>
          </div>
        </div>

        {/* Slot Grid */}
        <SlotGrid
          value={breakSlots}
          onChange={setBreakSlots}
          activeLabel="فترة فراغ / راحة"
          inactiveLabel="حصة دراسة"
          showMiddayBreak={true}
          interactiveDrag={true}
        />
      </div>
    </div>
  );
}
