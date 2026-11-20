'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  type ClassDetail,
  type PatchClassInput,
  type SchoolSlot,
  formatClassCodeAr,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/layout';
import { SlotGrid } from '@/components/SlotGrid';
import { apiFetch } from '@/lib/api';

export default function ClassDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const classId = Number(resolvedParams.id);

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
    <div className="space-y-4">
      <h1 className="sr-only">{formatClassCodeAr(cls.code)}</h1>

      <ControlPanel
        breadcrumbs={[
          { label: 'تسجيل بيانات', href: '/data/classes' },
          { label: 'الأقسام', href: '/data/classes' },
          { label: formatClassCodeAr(cls.code) },
        ]}
        primaryAction={{
          label: saving ? 'جاري الحفظ…' : 'حفظ فترات الراحة',
          onClick: handleSave,
          disabled: saving,
        }}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href={`/data/students?classId=${cls.id}`}
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              عرض تلاميذ القسم ({cls.headcount}) ←
            </Link>
            <Link
              href="/data/classes"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              العودة للأقسام
            </Link>
          </div>
        }
      />

      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Main Sheet Container */}
      <OdooSheet>
        {/* Class Overview Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold text-foreground">{formatClassCodeAr(cls.code)}</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                {cls.levelNameAr}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">
              الشعبة: <span className="font-medium text-foreground">{cls.specialtyNameAr || 'عام'}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div className="bg-muted/40 px-3.5 py-2 rounded-xl border border-border text-center">
              <span className="text-muted-foreground block text-[11px]">إجمالي التلاميذ</span>
              <strong className="text-sm font-bold text-foreground tabular-nums">{cls.headcount}</strong>
            </div>
            <div className="bg-blue-500/10 px-3.5 py-2 rounded-xl border border-blue-500/20 text-center text-blue-700">
              <span className="block text-[11px]">ذكور</span>
              <strong className="text-sm font-bold tabular-nums">{cls.boys}</strong>
            </div>
            <div className="bg-pink-500/10 px-3.5 py-2 rounded-xl border border-pink-500/20 text-center text-pink-700">
              <span className="block text-[11px]">إناث</span>
              <strong className="text-sm font-bold tabular-nums">{cls.girls}</strong>
            </div>
            <div className="bg-amber-500/10 px-3.5 py-2 rounded-xl border border-amber-500/20 text-center text-amber-700">
              <span className="block text-[11px]">معيدين</span>
              <strong className="text-sm font-bold tabular-nums">{cls.repeaters}</strong>
            </div>
          </div>
        </div>

        {/* Head Teacher info */}
        <div className="py-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div>
            <span className="text-muted-foreground block">الأستاذ الرئيسي المنسق:</span>
            <span className="font-semibold text-foreground text-sm">
              {cls.headTeacher ? cls.headTeacher.fullName : 'لم يتم تعيين أستاذ رئيسي بعد'}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            (يتاح تعيين الأساتذة والمسؤولين عند استيراد قائمة الأساتذة)
          </p>
        </div>

        {/* Break Slots Grid Section */}
        <div className="space-y-4 pt-4">
          <div>
            <h3 className="text-sm font-bold text-foreground">فترات الراحة الأسبوعية للقسم</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              حدد الحصص التي لا يدرس فيها القسم (فترات فراغ / راحة أسبوعية) لتنظيم أنشطة التوجيه والمقابلات الجماعية.
            </p>
          </div>

          <SlotGrid
            value={breakSlots}
            onChange={setBreakSlots}
            activeLabel="فترة فراغ / راحة"
            inactiveLabel="حصة دراسة"
          />
        </div>
      </OdooSheet>
    </div>
  );
}
