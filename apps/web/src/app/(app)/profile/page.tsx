'use client';

import { useEffect, useState, useRef } from 'react';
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
import {
  ControlPanel,
  OdooSheet,
  OdooAvatar,
  OdooPhone,
  OdooEmail,
  OdooSelection,
  OdooGroup,
  OdooSeparator,
  OdooListView,
  OdooEmptyState,
  OdooConfirmDialog,
  type OdooListColumn,
} from '@/components/odoo';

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

interface StaffListItem extends Omit<StaffMemberView, 'id'> {
  id: string;
  rawId: number;
}

export default function ProfilePage() {
  const { session } = useSession();
  const saveButtonRef = useRef<HTMLButtonElement>(null);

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
  const [archiveTargetId, setArchiveTargetId] = useState<number | null>(null);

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

  const promptArchiveStaff = (id: number) => {
    setArchiveTargetId(id);
  };

  const handleConfirmArchiveStaff = async () => {
    if (!archiveTargetId) return;
    try {
      await apiFetch(`/staff/${archiveTargetId}/archive`, { method: 'POST' });
      loadStaff();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل أرشفة الموظف',
        variant: 'destructive',
      });
    } finally {
      setArchiveTargetId(null);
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

  const staffColumns: OdooListColumn<StaffListItem>[] = [
    {
      key: 'avatar',
      label: '',
      width: '48px',
      render: (_, r) => <OdooAvatar name={r.fullName} size="sm" />,
    },
    {
      key: 'fullName',
      label: 'الاسم واللقب',
      sortable: true,
      render: (_, r) => <span className="font-semibold text-foreground">{r.fullName}</span>,
    },
    {
      key: 'role',
      label: 'الصفة / الرتبة',
      render: (_, r) => (
        <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
          {STAFF_ROLE_LABELS[r.role]}
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'الهاتف',
      render: (_, r) => (r.phone ? <span dir="ltr">{r.phone}</span> : '—'),
    },
    {
      key: 'email',
      label: 'البريد الإلكتروني',
      render: (_, r) => (r.email ? <span dir="ltr">{r.email}</span> : '—'),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (_, r) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const original = staff.find((item) => item.id === r.rawId);
              if (original) openEditStaffModal(original);
            }}
            className="text-xs text-muted-foreground hover:text-primary underline"
          >
            تعديل
          </button>
          <button
            type="button"
            onClick={() => promptArchiveStaff(r.rawId)}
            className="text-xs text-rose-600 hover:underline"
          >
            أرشفة
          </button>
        </div>
      ),
    },
  ];

  if (loading) {
    return <p className="py-12 text-center text-muted-foreground">جاري تحميل الملف الشخصي…</p>;
  }

  const sub = session?.subscription;

  return (
    <div className="space-y-6">
      {/* ControlPanel Header */}
      <ControlPanel
        breadcrumbs={[{ label: 'الملف الشخصي وإعدادات المؤسسة' }]}
        primaryAction={{
          label: savingProfile ? 'جاري الحفظ…' : 'حفظ بيانات المؤسسة',
          onClick: () => saveButtonRef.current?.click(),
        }}
      />

      {/* Main Establishment Sheet */}
      <OdooSheet
        ribbon={
          sub
            ? {
                text:
                  sub.state === 'ACTIVE'
                    ? 'اشتراك نشط'
                    : sub.state === 'EXPIRING'
                      ? 'قارب على الانتهاء'
                      : 'منتهي الصلاحية',
                variant: sub.state === 'ACTIVE' ? 'success' : 'warning',
              }
            : undefined
        }
      >
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">
            {profile?.establishmentName || 'بيانات المؤسسة'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {profile?.wilaya} • {profile?.schoolType}
          </p>
        </div>
        {/* Subscription Info */}
        {sub && (
          <div className="mb-6 rounded-lg border border-border/60 bg-muted/20 p-4">
            <h3 className="text-sm font-semibold text-foreground mb-3">تفاصيل الاشتراك</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-md bg-background p-2.5 border border-border/40">
                <span className="text-muted-foreground block mb-0.5">نوع الخطة</span>
                <span className="font-semibold text-foreground">
                  {sub.plan === 'TRIAL' ? 'فترة تجريبية مجانية' : 'اشتراك سنوي'}
                </span>
              </div>
              <div className="rounded-md bg-background p-2.5 border border-border/40">
                <span className="text-muted-foreground block mb-0.5">الحالة</span>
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
              <div className="rounded-md bg-background p-2.5 border border-border/40">
                <span className="text-muted-foreground block mb-0.5">تاريخ الانتهاء</span>
                <span className="font-semibold text-foreground">{sub.endsOn}</span>
              </div>
              <div className="rounded-md bg-background p-2.5 border border-border/40">
                <span className="text-muted-foreground block mb-0.5">الأيام المتبقية</span>
                <span className="font-semibold text-foreground">
                  {sub.daysLeft >= 0 ? `${sub.daysLeft} يوم` : 'منتهي'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Profile Notification */}
        {profileMsg && (
          <div
            className={`mb-6 rounded-md p-3 text-sm ${
              profileMsg.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-rose-50 text-rose-800'
            }`}
          >
            {profileMsg.text}
          </div>
        )}

        {/* Establishment Profile Form */}
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <OdooGroup title="البيانات الأساسية">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  اسم المؤسسة
                </label>
                <input
                  type="text"
                  disabled
                  value={profile?.establishmentName || ''}
                  className="w-full rounded border border-border bg-muted/40 p-2 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  الولاية والطور
                </label>
                <input
                  type="text"
                  disabled
                  value={`${profile?.wilaya || ''} - ${profile?.schoolType || ''}`}
                  className="w-full rounded border border-border bg-muted/40 p-2 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">
                  النظام التربوي
                </label>
                <OdooSelection
                  value={regime}
                  onChange={(val) => setRegime(val as SchoolRegime)}
                  options={[
                    { value: 'EXTERNAT', label: REGIME_LABELS.EXTERNAT },
                    { value: 'DEMI_PENSION', label: REGIME_LABELS.DEMI_PENSION },
                    { value: 'INTERNAT', label: REGIME_LABELS.INTERNAT },
                  ]}
                />
              </div>
            </OdooGroup>

            <OdooGroup title="بيانات الاتصال والعنوان">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">
                  هاتف المؤسسة
                </label>
                <OdooPhone
                  value={phone}
                  onChange={setPhone}
                  placeholder="021 XX XX XX"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">
                  البريد الإلكتروني
                </label>
                <OdooEmail
                  value={email}
                  onChange={setEmail}
                  placeholder="contact@school.dz"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">
                  عنوان المؤسسة
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="العنوان الكامل للمؤسسة التعليمية"
                  className="w-full rounded-md border border-input bg-background p-2 text-sm text-foreground transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:border-ring"
                />
              </div>
            </OdooGroup>
          </div>

          <OdooSeparator label="الشعار والختم الرسمي" />

          {/* Logo & Stamp upload */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 pt-2">
            <div>
              <label className="block text-sm font-medium text-foreground">
                شعار المؤسسة (Logo)
              </label>
              <p className="text-xs text-muted-foreground mb-3">
                يظهر أعلى الوثائق الرسمية والمطبوعات
              </p>
              <div className="flex items-center gap-4">
                <OdooAvatar
                  src={logoUrl}
                  name={profile?.establishmentName || 'شعار'}
                  size="xl"
                />
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => handleFileUpload(e, 'logo')}
                  className="text-xs text-muted-foreground file:mr-2 file:rounded file:border file:border-input file:bg-muted/30 file:px-3 file:py-1 file:text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground">
                ختم المؤسسة (Stamp)
              </label>
              <p className="text-xs text-muted-foreground mb-3">
                يظهر في تذييل المطبوعات عند التوقيع
              </p>
              <div className="flex items-center gap-4">
                {stampUrl ? (
                  <img
                    src={stampUrl}
                    alt="ختم المؤسسة"
                    className="h-16 w-16 rounded border border-border object-contain p-1 bg-white"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded border border-dashed border-border bg-muted/20 text-xs text-muted-foreground">
                    لا يوجد ختم
                  </div>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => handleFileUpload(e, 'stamp')}
                  className="text-xs text-muted-foreground file:mr-2 file:rounded file:border file:border-input file:bg-muted/30 file:px-3 file:py-1 file:text-xs"
                />
              </div>
            </div>
          </div>

          {/* Hidden or secondary submit button triggered by ControlPanel or Enter */}
          <button ref={saveButtonRef} type="submit" className="sr-only">
            حفظ
          </button>
        </form>
      </OdooSheet>

      {/* Staff Directory Sheet / Card */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">الطاقم الإداري والتربوي</h2>
            <p className="text-xs text-muted-foreground">
              دليل الطاقم الخاص بهذه السنة الدراسية (المدير، النظار، المستشارون)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyFromPrevious}
              disabled={copyingStaff}
              className="rounded border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/40 disabled:opacity-50"
            >
              {copyingStaff ? 'جاري النسخ…' : 'نسخ من السنة الماضية'}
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
          <p className="py-6 text-center text-xs text-muted-foreground">جاري تحميل الطاقم…</p>
        ) : staff.length === 0 ? (
          <OdooEmptyState
            title="لا يوجد موظفون مسجلون لهذه السنة الدراسية"
            description="يمكنك إضافة موظف جديد أو نسخ طاقم السنة الماضية."
            actionLabel="+ إضافة موظف"
            onAction={openCreateStaffModal}
          />
        ) : (
          <OdooListView
            columns={staffColumns}
            data={staff.map((s) => ({ ...s, id: String(s.id), rawId: s.id }))}
          />
        )}
      </div>

      {/* Staff Modal */}
      {staffModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            {/* Header */}
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                  {editingStaffId ? '✎' : '+'}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    {editingStaffId ? 'تعديل بيانات موظف' : 'إضافة موظف إلى الطاقم'}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    إدارة أعضاء الطاقم الإداري والتربوي بالمؤسسة.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStaff} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="px-6 py-6 space-y-4 overflow-y-auto flex-1 min-h-0">
                {staffError && (
                  <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive font-medium">
                    {staffError}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    الرتبة / الصفة <span className="text-destructive">*</span>
                  </label>
                  <OdooSelection
                    value={staffRole}
                    onChange={(val) => setStaffRole(val as StaffRole)}
                    options={[
                      { value: 'DIRECTOR', label: STAFF_ROLE_LABELS.DIRECTOR },
                      { value: 'DEPUTY_DIRECTOR', label: STAFF_ROLE_LABELS.DEPUTY_DIRECTOR },
                      { value: 'SUPERVISOR_GENERAL', label: STAFF_ROLE_LABELS.SUPERVISOR_GENERAL },
                      { value: 'SUPERVISOR', label: STAFF_ROLE_LABELS.SUPERVISOR },
                      { value: 'OTHER', label: STAFF_ROLE_LABELS.OTHER },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    الاسم واللقب <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder="محمد بلقاسم"
                    className="w-full rounded-lg border border-input bg-background p-2.5 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    رقم الهاتف
                  </label>
                  <OdooPhone
                    value={staffPhone}
                    onChange={setStaffPhone}
                    placeholder="06XX XX XX XX"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    البريد الإلكتروني
                  </label>
                  <OdooEmail
                    value={staffEmail}
                    onChange={setStaffEmail}
                    placeholder="staff@example.dz"
                  />
                </div>
              </div>

              {/* Pinned Footer */}
              <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <span className="text-xs text-muted-foreground text-center sm:text-start">
                  بيانات الموظف تظهر في تقارير ومراسلات المؤسسة.
                </span>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setStaffModalOpen(false)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingStaff}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-primary text-primary-foreground px-5 text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-xs"
                  >
                    {savingStaff ? 'جاري الحفظ…' : 'حفظ'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Staff Archival Confirmation Dialog */}
      <OdooConfirmDialog
        open={archiveTargetId !== null}
        onOpenChange={(open) => !open && setArchiveTargetId(null)}
        title="أرشفة موظف"
        description="هل أنت متأكد من أرشفة هذا الموظف؟"
        variant="danger"
        confirmLabel="تأكيد"
        cancelLabel="إلغاء"
        onConfirm={handleConfirmArchiveStaff}
      />
    </div>
  );
}
