'use client';

import { useEffect, useRef, useState } from 'react';
import {
  FileKind,
  type ProfileInput,
  type ProfileView,
  SchoolRegime,
  SchoolType,
  type StaffInput,
  type StaffMemberView,
  StaffRole,
} from '@oriachad/shared';
import {
  Building2,
  Copy,
  FolderOpen,
  GraduationCap,
  ImagePlus,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { filesService } from '@/services/files.service';
import { profileService } from '@/services/profile.service';
import { staffService } from '@/services/staff.service';
import { toast } from '@/components/ui/use-toast';
import { OfferedSpecialtiesSection } from './components/OfferedSpecialtiesSection';
import {
  OdooAvatar,
  OdooConfirmDialog,
  OdooEmail,
  OdooListView,
  OdooPhone,
  OdooSelection,
  type OdooListColumn,
} from '@/components/odoo';

const SCHOOL_TYPE_LABELS: Record<string, string> = {
  PRIMARY: 'التعليم الابتدائي',
  MIDDLE: 'التعليم المتوسط',
  SECONDARY: 'التعليم الثانوي',
};

const REGIME_OPTIONS: Array<{ value: SchoolRegime; label: string }> = [
  { value: SchoolRegime.EXTERNAT, label: 'خارجي (نظام كلي خارجي)' },
  { value: SchoolRegime.DEMI_PENSION, label: 'نصف داخلي (إطعام مدرسي)' },
  { value: SchoolRegime.INTERNAT, label: 'داخلي (إيواء وإطعام)' },
];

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

export default function EstablishmentSettingsPage() {
  const saveButtonRef = useRef<HTMLButtonElement>(null);

  // Establishment profile state
  const [profile, setProfile] = useState<ProfileView | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [copyPrevConfirmOpen, setCopyPrevConfirmOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form fields
  const [regime, setRegime] = useState<SchoolRegime>(SchoolRegime.EXTERNAT);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [logoFileId, setLogoFileId] = useState<number | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [stampFileId, setStampFileId] = useState<number | null>(null);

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
    profileService
      .get()
      .then((data) => {
        setProfile(data);
        setRegime(data.regime);
        setPhone(data.phone || '');
        setEmail(data.email || '');
        setAddress(data.address || '');
        setLogoFileId(data.logoFileId);
        setLogoUrl(data.logoUrl || null);
        setStampFileId(data.stampFileId);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        setLoadError(err instanceof Error && err.message ? err.message : 'فشل تحميل بيانات المؤسسة');
      })
      .finally(() => setLoading(false));
  };

  const loadStaff = () => {
    setStaffLoading(true);
    staffService
      .list()
      .then(setStaff)
      .catch(() => {})
      .finally(() => setStaffLoading(false));
  };

  useEffect(() => {
    loadProfile();
    loadStaff();
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const res = await filesService.upload(file, FileKind.IMAGE);
      setLogoFileId(res.id);
      setLogoUrl(`/api/files/${res.id}`);
      toast({
        title: 'تم رفع الصورة. اضغط على "حفظ بيانات المؤسسة" لتأكيد التغييرات.',
      });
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

    const payload: ProfileInput = {
      regime,
      phone: phone || null,
      email: email || null,
      address: address || null,
      logoFileId: logoFileId || null,
      stampFileId: stampFileId || null,
    };

    try {
      await profileService.update(payload);
      toast({ title: 'تم حفظ بيانات المؤسسة بنجاح', variant: 'success' });
      loadProfile();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'حدث خطأ في حفظ بيانات المؤسسة',
        variant: 'destructive',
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
        await staffService.update(editingStaffId, payload);
      } else {
        await staffService.create(payload);
      }
      setStaffModalOpen(false);
      toast({ title: 'تم حفظ بيانات الموظف بنجاح', variant: 'success' });
      loadStaff();
    } catch (err: unknown) {
      setStaffError(err instanceof Error ? err.message : 'فشل حفظ بيانات الموظف');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleConfirmArchiveStaff = async () => {
    if (!archiveTargetId) return;
    try {
      await staffService.archive(archiveTargetId);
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
      const res = await staffService.copyFromPrevious();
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
        <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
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
            onClick={() => setArchiveTargetId(r.rawId)}
            className="text-xs text-rose-600 hover:underline"
          >
            أرشفة
          </button>
        </div>
      ),
    },
  ];

  if (loading) {
    return <p className="py-12 text-center text-muted-foreground">جاري تحميل إعدادات المؤسسة…</p>;
  }

  const schoolTypeLabel = profile?.schoolType
    ? (SCHOOL_TYPE_LABELS[profile.schoolType] ?? profile.schoolType)
    : '';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground mb-1">
            الإعدادات والحساب <span className="mx-1">/</span>{' '}
            <span className="font-semibold text-foreground">إعدادات المؤسسة</span>
          </p>
          <h1 className="text-2xl font-bold text-foreground">إعدادات المؤسسة التعليمية</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            تخصيص بيانات المؤسسة، الشعار الرسمي للمطبوعات، ودليل الطاقم الإداري والتربوي
          </p>
        </div>
        <button
          type="button"
          onClick={() => saveButtonRef.current?.click()}
          disabled={savingProfile}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 disabled:opacity-50 transition-colors shrink-0"
        >
          <Save className="size-4" aria-hidden="true" />
          <span>{savingProfile ? 'جاري الحفظ…' : 'حفظ بيانات المؤسسة'}</span>
        </button>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {loadError}
        </div>
      )}

      {/* Main Establishment Card */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        {/* Card Header */}
        <div className="px-6 py-4 border-b border-border/70 flex flex-wrap items-center justify-between gap-3 bg-muted/10">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-border/60">
              <Building2 className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">بيانات المؤسسة</h2>
              <p className="text-xs text-muted-foreground">
                {[schoolTypeLabel, profile?.wilaya ? `ولاية ${profile.wilaya}` : '']
                  .filter(Boolean)
                  .join(' - ')}
              </p>
            </div>
          </div>
          {schoolTypeLabel && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-foreground">
              <GraduationCap className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>{schoolTypeLabel}</span>
            </span>
          )}
        </div>

        <form onSubmit={handleSaveProfile} className="p-6 space-y-8">
          {/* Basic Info (Read-only Official Data) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
                <h3 className="text-sm font-bold text-foreground">البيانات الأساسية</h3>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <Lock className="size-3" aria-hidden="true" />
                <span>بيانات رسمية للعرض فقط</span>
              </span>
            </div>

            <div className="rounded-xl border border-border/80 bg-muted/25 px-4 py-3 flex items-center justify-between">
              <div>
                <span className="block text-[11px] text-muted-foreground">اسم المؤسسة</span>
                <span className="text-sm font-bold text-foreground">
                  {profile?.establishmentName || '—'}
                </span>
              </div>
              <Lock className="size-4 text-muted-foreground/60" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-border/80 bg-muted/25 px-4 py-3 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] text-muted-foreground">الولاية</span>
                  <span className="text-sm font-bold text-foreground">
                    {profile?.wilaya || '—'}
                  </span>
                </div>
                <MapPin className="size-4 text-muted-foreground/60" aria-hidden="true" />
              </div>
              <div className="rounded-xl border border-border/80 bg-muted/25 px-4 py-3 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] text-muted-foreground">الطور التعليمي</span>
                  <span className="text-sm font-bold text-foreground">
                    {schoolTypeLabel || '—'}
                  </span>
                </div>
                <GraduationCap className="size-4 text-muted-foreground/60" aria-hidden="true" />
              </div>
            </div>

            {/* Regime Segmented Control */}
            <div className="space-y-2 pt-1">
              <label className="block text-xs font-semibold text-foreground">
                النظام التربوي للمؤسسة
              </label>
              <div
                role="radiogroup"
                aria-label="النظام التربوي للمؤسسة"
                className="grid grid-cols-1 sm:grid-cols-3 gap-1 rounded-xl border border-border bg-muted/30 p-1"
              >
                {REGIME_OPTIONS.map((opt) => {
                  const active = regime === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setRegime(opt.value)}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground hover:bg-background/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <hr className="border-border/60" />

          {/* Contact & Address */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
              <h3 className="text-sm font-bold text-foreground">بيانات الاتصال والعنوان</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-foreground">هاتف المؤسسة</label>
                <div className="relative flex items-center">
                  <Phone
                    className="pointer-events-none absolute end-3 size-4 text-muted-foreground/60"
                    aria-hidden="true"
                  />
                  <div className="w-full [&_input]:pe-9 [&_input]:rounded-xl">
                    <OdooPhone value={phone} onChange={setPhone} placeholder="021 XX XX XX" />
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-foreground">
                  البريد الإلكتروني الرسمي
                </label>
                <div className="relative flex items-center">
                  <Mail
                    className="pointer-events-none absolute end-3 size-4 text-muted-foreground/60"
                    aria-hidden="true"
                  />
                  <div className="w-full [&_input]:pe-9 [&_input]:rounded-xl">
                    <OdooEmail
                      value={email}
                      onChange={setEmail}
                      placeholder="contact@school.dz"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">
                عنوان المؤسسة الكامل
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="الحي، الشارع، البلدية، الرمز البريدي..."
                className="w-full rounded-xl border border-input bg-background p-3 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>

          <hr className="border-border/60" />

          {/* Official Logo & Stamp */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
                <h3 className="text-sm font-bold text-foreground">الشعار الرسمي للمطبوعات</h3>
              </div>
              <span className="text-[11px] text-muted-foreground">
                PNG أو JPG بخلفية شفافة (حد أقصى 2MB)
              </span>
            </div>

            <div className="rounded-xl border border-border/80 bg-muted/15 p-4 flex items-center gap-4">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="شعار المؤسسة"
                  className="h-16 w-16 shrink-0 rounded-xl border border-border bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background text-[10px] text-muted-foreground gap-1">
                  <ImagePlus className="size-4" aria-hidden="true" />
                  <span>الشعار</span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-foreground">شعار المؤسسة</p>
                <p className="text-xs text-muted-foreground mt-0.5 mb-2.5">
                  يظهر أعلى الوثائق الرسمية والتقارير المطبوعة
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors">
                    <Upload className="size-3.5" aria-hidden="true" />
                    <span>رفع شعار</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                  </label>
                  {logoFileId && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoFileId(null);
                        setLogoUrl(null);
                      }}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      إزالة الشعار
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <button ref={saveButtonRef} type="submit" className="sr-only">
            حفظ
          </button>
        </form>
      </section>

      {profile?.schoolType === SchoolType.SECONDARY && <OfferedSpecialtiesSection />}

      {/* Staff Directory Card */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border/70 flex flex-wrap items-center justify-between gap-3 bg-muted/10">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-border/60">
              <Users className="size-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-foreground">الطاقم الإداري والتربوي</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  {staff.length} موظفين
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                دليل الطاقم الخاص بهذه السنة الدراسية (المدير، النظار، المستشارون)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCopyPrevConfirmOpen(true)}
              disabled={copyingStaff || staff.length > 0}
              title={staff.length > 0 ? 'يوجد طاقم مسجل بالفعل في هذه السنة الدراسية' : undefined}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
            >
              <Copy className="size-3.5" aria-hidden="true" />
              <span>{copyingStaff ? 'جاري النسخ…' : 'نسخ من السنة الماضية'}</span>
            </button>
            <button
              type="button"
              onClick={openCreateStaffModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <UserPlus className="size-3.5" aria-hidden="true" />
              <span>+ إضافة موظف</span>
            </button>
          </div>
        </div>

        <div className="p-6">
          {staffLoading ? (
            <p className="py-8 text-center text-xs text-muted-foreground">جاري تحميل الطاقم…</p>
          ) : staff.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground">
                <FolderOpen className="size-6" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-bold text-foreground">
                لا يوجد موظفون مسجلون لهذه السنة الدراسية
              </h3>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                يمكنك إضافة موظف جديد يدويًا أو نسخ قائمة الطاقم الإداري والتربوي من السنة الماضية
                بنقرة واحدة.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={openCreateStaffModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  <UserPlus className="size-3.5" aria-hidden="true" />
                  <span>إضافة موظف</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCopyPrevConfirmOpen(true)}
                  disabled={copyingStaff}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-4 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
                >
                  <Copy className="size-3.5" aria-hidden="true" />
                  <span>نسخ من السنة الماضية</span>
                </button>
              </div>
            </div>
          ) : (
            <OdooListView
              columns={staffColumns}
              data={staff.map((s) => ({ ...s, id: String(s.id), rawId: s.id }))}
            />
          )}
        </div>
      </section>

      {/* Staff Modal */}
      {staffModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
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
                  <label className="block text-xs font-semibold text-foreground">رقم الهاتف</label>
                  <OdooPhone value={staffPhone} onChange={setStaffPhone} placeholder="06XX XX XX XX" />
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

      <OdooConfirmDialog
        open={copyPrevConfirmOpen}
        onOpenChange={setCopyPrevConfirmOpen}
        title="استيراد الطاقم من السنة الماضية"
        description="هل أنت متأكد من رغبتك في نسخ أعضاء الطاقم الإداري من السنة الدراسية السابقة؟"
        variant="primary"
        confirmLabel="تأكيد الاستيراد"
        cancelLabel="إلغاء"
        onConfirm={handleCopyFromPrevious}
      />
    </div>
  );
}
