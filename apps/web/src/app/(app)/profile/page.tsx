'use client';

import { useEffect, useState } from 'react';
import {
  type ProfileInput,
  type ProfileView,
  SchoolRegime,
  type StaffInput,
  type StaffMemberView,
  StaffRole,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { useSession } from '@/lib/session';
import { toast } from '@/components/ui/use-toast';

const REGIME_LABELS: Record<SchoolRegime, string> = {
  EXTERNAT: 'خارجي (نظام كلي خارجي)',
  DEMI_PENSION: 'نصف داخلي',
  INTERNAT: 'داخلي',
};

const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  DIRECTOR: 'مدير المؤسسة',
  DEPUTY_DIRECTOR: 'ناظر الدروس',
  SUPERVISOR_GENERAL: 'مستشار رئيسي للتربية',
  SUPERVISOR: 'مستشار التربية',
  OTHER: 'آخر',
};

export default function ProfilePage() {
  const { session } = useSession();

  // Profile state
  const [profile, setProfile] = useState<ProfileView | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form fields
  const [regime, setRegime] = useState<SchoolRegime>(SchoolRegime.EXTERNAT);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [logoFileId, setLogoFileId] = useState<number | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [stampFileId, setStampFileId] = useState<number | null>(null);
  const [stampUrl, setStampUrl] = useState<string | null>(null);

  // Staff state
  const [staff, setStaff] = useState<StaffMemberView[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [copyingStaff, setCopyingStaff] = useState(false);

  // Staff modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<number | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole>(StaffRole.DIRECTOR);
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);

  const loadProfile = () => {
    apiFetch<ProfileView>('/profile')
      .then((data) => {
        setProfile(data);
        setRegime(data.regime);
        setPhone(data.phone || '');
        setEmail(data.email || '');
        setAddress(data.address || '');
        setLogoFileId(data.logoFileId);
        setLogoUrl(data.logoUrl || null);
        setStampFileId(data.stampFileId);
        setStampUrl(data.stampUrl || null);
      })
      .catch((err) => {
        setProfileMsg({ type: 'err', text: err.message || 'فشل تحميل بيانات المؤسسة' });
      })
      .finally(() => setLoading(false));
  };

  const loadStaff = () => {
    setStaffLoading(true);
    apiFetch<StaffMemberView[]>('/staff')
      .then(setStaff)
      .catch(() => {})
      .finally(() => setStaffLoading(false));
  };

  useEffect(() => {
    loadProfile();
    loadStaff();
  }, []);

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'logo' | 'stamp',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fd = new FormData();
    fd.append('file', file);

    try {
      const res = await apiFetch<{ id: number }>('/files?kind=IMAGE', {
        method: 'POST',
        body: fd,
      });
      if (type === 'logo') {
        setLogoFileId(res.id);
        setLogoUrl(`/api/files/${res.id}`);
      } else {
        setStampFileId(res.id);
        setStampUrl(`/api/files/${res.id}`);
      }
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل رفع الصورة',
        variant: 'destructive',
      });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);

    const payload: ProfileInput = {
      regime,
      phone: phone || null,
      email: email || null,
      address: address || null,
      logoFileId: logoFileId || null,
      stampFileId: stampFileId || null,
    };

    try {
      await apiFetch('/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setProfileMsg({ type: 'ok', text: 'تم حفظ بيانات المؤسسة بنجاح' });
      loadProfile();
    } catch (err: unknown) {
      setProfileMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'حدث خطأ في حفظ الملف الشخصي',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const openCreateStaffModal = () => {
    setEditingStaffId(null);
    setStaffRole(StaffRole.DIRECTOR);
    setStaffName('');
    setStaffPhone('');
    setStaffEmail('');
    setStaffError(null);
    setStaffModalOpen(true);
  };

  const openEditStaffModal = (s: StaffMemberView) => {
    setEditingStaffId(s.id);
    setStaffRole(s.role);
    setStaffName(s.fullName);
    setStaffPhone(s.phone || '');
    setStaffEmail(s.email || '');
    setStaffError(null);
    setStaffModalOpen(true);
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStaff(true);
    setStaffError(null);

    const payload: StaffInput = {
      role: staffRole,
      fullName: staffName,
      phone: staffPhone || null,
      email: staffEmail || null,
    };

    try {
      if (editingStaffId) {
        await apiFetch(`/staff/${editingStaffId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/staff', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setStaffModalOpen(false);
      loadStaff();
    } catch (err: unknown) {
      setStaffError(err instanceof Error ? err.message : 'فشل حفظ بيانات الموظف');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleArchiveStaff = async (id: number) => {
    if (!confirm('هل أنت متأكد من أرشفة هذا الموظف؟')) return;
    try {
      await apiFetch(`/staff/${id}/archive`, { method: 'POST' });
      loadStaff();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل أرشفة الموظف',
        variant: 'destructive',
      });
    }
  };

  const handleCopyFromPrevious = async () => {
    setCopyingStaff(true);
    try {
      const res = await apiFetch<{ copied: number }>('/staff/copy-from-previous', {
        method: 'POST',
      });
      toast({
        title: `تم نسخ ${res.copied} موظف من السنة الماضية بنجاح`,
        variant: 'success',
      });
      loadStaff();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل نسخ الطاقم من السنة الماضية',
        variant: 'destructive',
      });
    } finally {
      setCopyingStaff(false);
    }
  };

  if (loading) {
    return <p className="py-12 text-center text-slate-500">جاري تحميل الملف الشخصي...</p>;
  }

  const sub = session?.subscription;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">الملف الشخصي وإعدادات المؤسسة</h1>
        <p className="text-sm text-slate-500">
          إدارة بيانات المؤسسة، الشعار والختم، الطاقم الإداري وحالة الاشتراك
        </p>
      </div>

      {/* Subscription Card */}
      {sub && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">حالة الاشتراك</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4 text-sm">
            <div className="rounded-lg bg-slate-50 p-3">
              <span className="text-xs text-slate-500 block">نوع الخطة</span>
              <span className="font-semibold text-slate-800">
                {sub.plan === 'TRIAL' ? 'فترة تجريبية مجانية' : 'اشتراك سنوي'}
              </span>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <span className="text-xs text-slate-500 block">الحالة</span>
              <span
                className={`font-semibold ${
                  sub.state === 'ACTIVE'
                    ? 'text-emerald-700'
                    : sub.state === 'EXPIRING'
                      ? 'text-amber-700'
                      : 'text-rose-700'
                }`}
              >
                {sub.state === 'ACTIVE'
                  ? 'نشط'
                  : sub.state === 'EXPIRING'
                    ? 'قارب على الانتهاء'
                    : 'منتهي الصلاحية'}
              </span>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <span className="text-xs text-slate-500 block">تاريخ الانتهاء</span>
              <span className="font-semibold text-slate-800">{sub.endsOn}</span>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <span className="text-xs text-slate-500 block">الأيام المتبقية</span>
              <span className="font-semibold text-slate-800">
                {sub.daysLeft >= 0 ? `${sub.daysLeft} يوم` : 'منتهي'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Establishment Profile Form */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">بيانات المؤسسة</h2>

        {profileMsg && (
          <div
            className={`mt-4 rounded-md p-3 text-sm ${
              profileMsg.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-rose-50 text-rose-800'
            }`}
          >
            {profileMsg.text}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-500">اسم المؤسسة</label>
              <input
                type="text"
                disabled
                value={profile?.establishmentName || ''}
                className="mt-1 w-full rounded border border-slate-200 bg-slate-100 p-2 text-sm text-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">الولاية</label>
              <input
                type="text"
                disabled
                value={profile?.wilaya || ''}
                className="mt-1 w-full rounded border border-slate-200 bg-slate-100 p-2 text-sm text-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">طور المؤسسة</label>
              <input
                type="text"
                disabled
                value={profile?.schoolType || ''}
                className="mt-1 w-full rounded border border-slate-200 bg-slate-100 p-2 text-sm text-slate-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">النظام التربوي</label>
              <select
                value={regime}
                onChange={(e) => setRegime(e.target.value as SchoolRegime)}
                className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
              >
                <option value="EXTERNAT">{REGIME_LABELS.EXTERNAT}</option>
                <option value="DEMI_PENSION">{REGIME_LABELS.DEMI_PENSION}</option>
                <option value="INTERNAT">{REGIME_LABELS.INTERNAT}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">هاتف المؤسسة</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="021 XX XX XX"
                className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">البريد الإلكتروني</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contact@school.dz"
                className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">عنوان المؤسسة</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="العنوان الكامل للمؤسسة التعليمية"
              className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
            />
          </div>

          {/* Logo & Stamp upload */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-sm font-medium text-slate-800">
                شعار المؤسسة (Logo)
              </label>
              <p className="text-xs text-slate-500">يظهر أعلى الوثائق الرسمية والمطبوعات</p>
              <div className="mt-3 flex items-center gap-4">
                {logoUrl && (
                  <img
                    src={logoUrl}
                    alt="شعار المؤسسة"
                    className="h-16 w-16 rounded border border-slate-200 object-contain p-1"
                  />
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => handleFileUpload(e, 'logo')}
                  className="text-xs text-slate-600 file:mr-2 file:rounded file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1 file:text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-800">
                ختم المؤسسة (Stamp)
              </label>
              <p className="text-xs text-slate-500">يظهر في تذييل المطبوعات عند التوقيع</p>
              <div className="mt-3 flex items-center gap-4">
                {stampUrl && (
                  <img
                    src={stampUrl}
                    alt="ختم المؤسسة"
                    className="h-16 w-16 rounded border border-slate-200 object-contain p-1"
                  />
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => handleFileUpload(e, 'stamp')}
                  className="text-xs text-slate-600 file:mr-2 file:rounded file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1 file:text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-md bg-brand px-6 py-2 text-sm font-semibold text-white shadow hover:bg-brand-dark disabled:opacity-50"
            >
              {savingProfile ? 'جاري الحفظ...' : 'حفظ بيانات المؤسسة'}
            </button>
          </div>
        </form>
      </div>

      {/* Staff Directory */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">الطاقم الإداري والتربوي</h2>
            <p className="text-xs text-slate-500">
              دليل الطاقم الخاص بهذه السنة الدراسية (المدير، النظار، المستشارون)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyFromPrevious}
              disabled={copyingStaff}
              className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {copyingStaff ? 'جاري النسخ...' : 'نسخ من السنة الماضية'}
            </button>
            <button
              type="button"
              onClick={openCreateStaffModal}
              className="rounded bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-dark"
            >
              + إضافة موظف
            </button>
          </div>
        </div>

        {staffLoading ? (
          <p className="py-6 text-center text-xs text-slate-500">جاري تحميل الطاقم...</p>
        ) : staff.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            لا يوجد موظفون مسجلون لهذه السنة الدراسية. يمكنك إضافة موظف جديد أو نسخ طاقم السنة
            الماضية.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="p-3">الاسم واللقب</th>
                  <th className="p-3">الصفة / الرتبة</th>
                  <th className="p-3">الهاتف</th>
                  <th className="p-3">البريد الإلكتروني</th>
                  <th className="p-3">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/50">
                    <td className="p-3 font-semibold text-slate-900">{s.fullName}</td>
                    <td className="p-3">
                      <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {STAFF_ROLE_LABELS[s.role]}
                      </span>
                    </td>
                    <td className="p-3 text-slate-600">{s.phone || '—'}</td>
                    <td className="p-3 text-slate-600">{s.email || '—'}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditStaffModal(s)}
                          className="text-xs text-slate-600 hover:text-brand underline"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchiveStaff(s.id)}
                          className="text-xs text-rose-600 hover:underline"
                        >
                          أرشفة
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Staff Modal */}
      {staffModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {editingStaffId ? 'تعديل بيانات موظف' : 'إضافة موظف إلى الطاقم'}
            </h3>

            {staffError && (
              <div className="rounded bg-rose-50 p-2.5 text-xs text-rose-700">{staffError}</div>
            )}

            <form onSubmit={handleSaveStaff} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">الرتبة / الصفة</label>
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as StaffRole)}
                  className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
                >
                  <option value="DIRECTOR">{STAFF_ROLE_LABELS.DIRECTOR}</option>
                  <option value="DEPUTY_DIRECTOR">{STAFF_ROLE_LABELS.DEPUTY_DIRECTOR}</option>
                  <option value="SUPERVISOR_GENERAL">{STAFF_ROLE_LABELS.SUPERVISOR_GENERAL}</option>
                  <option value="SUPERVISOR">{STAFF_ROLE_LABELS.SUPERVISOR}</option>
                  <option value="OTHER">{STAFF_ROLE_LABELS.OTHER}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">الاسم واللقب</label>
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="محمد بلقاسم"
                  className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">رقم الهاتف</label>
                <input
                  type="text"
                  value={staffPhone}
                  onChange={(e) => setStaffPhone(e.target.value)}
                  placeholder="06XX XX XX XX"
                  className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="staff@example.dz"
                  className="mt-1 w-full rounded border border-slate-300 p-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setStaffModalOpen(false)}
                  className="rounded border border-slate-300 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingStaff}
                  className="rounded bg-brand px-5 py-2 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  {savingStaff ? 'جاري الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
