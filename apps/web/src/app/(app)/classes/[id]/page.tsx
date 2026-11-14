'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { type ClassDetail, type PatchClassInput, type SchoolSlot, formatClassCodeAr, formatLevelAr } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { SlotGrid } from '@/components/SlotGrid';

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
      <div className="py-12 text-center text-gray-500 text-sm">جاري تحميل بيانات القسم…</div>
    );
  }

  if (!cls) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-gray-500">القسم غير موجود أو تمت أرشفته.</p>
        <Link href="/classes" className="text-emerald-600 hover:underline text-sm">
          ← العودة لقائمة الأقسام
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top breadcrumb & back */}
      <div className="flex items-center justify-between">
        <Link
          href="/classes"
          className="text-sm font-medium text-gray-500 hover:text-gray-800 transition flex items-center gap-1"
        >
          <span>→</span> العودة لقائمة الأقسام
        </Link>
        <Link
          href={`/students?classId=${cls.id}`}
          className="text-xs font-semibold px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg transition"
        >
          عرض تلاميذ هذا القسم ({cls.headcount}) ←
        </Link>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Class Overview Header */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{formatClassCodeAr(cls.code)}</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                {formatLevelAr(cls.level)}
              </span>
            </div>
            <p className="text-sm text-gray-500 mt-1">
              الشعبة: <span className="font-medium text-gray-800">{cls.stream || 'عام'}</span>
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="bg-gray-50 px-3 py-2 rounded-lg border text-center">
              <span className="text-gray-500 block">إجمالي التلاميذ</span>
              <strong className="text-base text-gray-900">{cls.headcount}</strong>
            </div>
            <div className="bg-blue-50 px-3 py-2 rounded-lg border border-blue-100 text-center text-blue-800">
              <span className="block">ذكور</span>
              <strong className="text-base">{cls.boys}</strong>
            </div>
            <div className="bg-pink-50 px-3 py-2 rounded-lg border border-pink-100 text-center text-pink-800">
              <span className="block">إناث</span>
              <strong className="text-base">{cls.girls}</strong>
            </div>
            <div className="bg-amber-50 px-3 py-2 rounded-lg border border-amber-100 text-center text-amber-800">
              <span className="block">معيدين</span>
              <strong className="text-base">{cls.repeaters}</strong>
            </div>
          </div>
        </div>

        {/* Head Teacher info */}
        <div className="pt-4 flex items-center justify-between text-sm">
          <div>
            <span className="text-gray-500 text-xs block">الأستاذ الرئيسي المنسق:</span>
            <span className="font-semibold text-gray-800">
              {cls.headTeacher ? cls.headTeacher.fullName : 'لم يتم تعيين أستاذ رئيسي بعد'}
            </span>
          </div>
          <p className="text-xs text-gray-400">
            (يتاح تعيين الأساتذة والمسؤولين عند استيراد قائمة الأساتذة)
          </p>
        </div>
      </div>

      {/* Break Slots Grid Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">فترات الراحة الأسبوعية للقسم</h2>
            <p className="text-xs text-gray-500">
              حدد الحصص التي لا يدرس فيها القسم (فترات فراغ / راحة أسبوعية) لتنظيم أنشطة التوجيه
              والمقابلات الجماعية.
            </p>
          </div>

          <button
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition shadow-sm"
          >
            {saving ? 'جاري الحفظ…' : 'حفظ فترات الراحة'}
          </button>
        </div>

        <SlotGrid
          value={breakSlots}
          onChange={setBreakSlots}
          activeLabel="فترة فراغ / راحة"
          inactiveLabel="حصة دراسة"
        />
      </div>
    </div>
  );
}
