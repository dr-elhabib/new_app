'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useSession } from '@/lib/session';
import { getInitials } from '@/lib/utils';
import { authService } from '@/services/auth.service';
import { toast } from '@/components/ui/use-toast';
import { OdooPhone } from '@/components/odoo';

export default function ProfilePage() {
  const { session, reload } = useSession();
  const saveButtonRef = useRef<HTMLButtonElement>(null);

  const user = session?.user;
  const sub = session?.subscription;

  // Personal info state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setPhone(user.phone);
  }, [user?.fullName, user?.phone]);

  const saveAccount = async () => {
    setSavingAccount(true);
    try {
      await authService.updateAccount({ fullName: fullName.trim(), phone: phone.trim() });
      await reload();
      toast({ title: 'تم تحديث بيانات الحساب بنجاح', variant: 'success' });
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'حدث خطأ أثناء تحديث بيانات الحساب',
        variant: 'destructive',
      });
    } finally {
      setSavingAccount(false);
    }
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    void saveAccount();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword !== confirmPassword) {
      setPasswordError('كلمتا المرور غير متطابقتين');
      return;
    }

    setSavingPassword(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast({ title: 'تم تغيير كلمة المرور بنجاح', variant: 'success' });
    } catch (err: unknown) {
      setPasswordError(err instanceof Error ? err.message : 'فشل تغيير كلمة المرور');
    } finally {
      setSavingPassword(false);
    }
  };

  if (!user) {
    return <p className="py-12 text-center text-muted-foreground">جاري تحميل الملف الشخصي…</p>;
  }

  const subProgress = sub ? Math.min(100, Math.max(0, Math.round((sub.daysLeft / 365) * 100))) : 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground mb-1">
            الإعدادات والحساب <span className="mx-1">/</span>{' '}
            <span className="font-semibold text-foreground">الملف الشخصي</span>
          </p>
          <h1 className="text-2xl font-bold text-foreground">الملف الشخصي وإعدادات الحساب</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            إدارة بياناتك الشخصية، أمان الحساب وكلمة المرور
          </p>
        </div>
        <button
          type="button"
          onClick={() => void saveAccount()}
          disabled={savingAccount}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 disabled:opacity-50 transition-colors shrink-0"
        >
          <Save className="size-4" aria-hidden="true" />
          <span>{savingAccount ? 'جاري الحفظ…' : 'حفظ الملف الشخصي'}</span>
        </button>
      </div>

      {/* Identity Banner Card */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-800 font-bold text-lg border border-border/60 uppercase">
            <span>{getInitials(user.fullName)}</span>
            <span
              className="absolute -bottom-0.5 -end-0.5 size-3.5 rounded-full bg-emerald-500 ring-2 ring-card"
              aria-hidden="true"
            />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-foreground">{user.fullName}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                <span>حساب مفعل</span>
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {user.role === 'ADMIN' ? 'مدير النظام' : 'مستشار التوجيه والإرشاد المدرسي'} • #{user.id}
            </p>
          </div>
        </div>

        {user.role === 'ADVISER' && (
          <Link
            href="/establishment"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />
            <span>إعدادات المؤسسة</span>
          </Link>
        )}
      </section>

      {/* Subscription Details Card */}
      {sub && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70">
                <ShieldCheck className="size-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-foreground">تفاصيل الاشتراك</h3>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      sub.state === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : sub.state === 'EXPIRING'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {sub.state === 'ACTIVE'
                      ? 'اشتراك نشط'
                      : sub.state === 'EXPIRING'
                        ? 'قارب على الانتهاء'
                        : 'منتهي الصلاحية'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  جميع ميزات المنصة مفعلة لحسابك
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
              <span className="text-muted-foreground block mb-1">نوع الخطة</span>
              <span className="text-sm font-bold text-foreground">
                {sub.plan === 'TRIAL' ? 'فترة تجريبية مجانية' : 'اشتراك سنوي'}
              </span>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
              <span className="text-muted-foreground block mb-1">حالة الحساب</span>
              <span
                className={`text-sm font-bold ${
                  sub.state === 'ACTIVE'
                    ? 'text-emerald-700'
                    : sub.state === 'EXPIRING'
                      ? 'text-amber-700'
                      : 'text-rose-700'
                }`}
              >
                {sub.state === 'ACTIVE'
                  ? '• نشط'
                  : sub.state === 'EXPIRING'
                    ? '• قارب على الانتهاء'
                    : '• منتهي'}
              </span>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
              <span className="text-muted-foreground block mb-1">تاريخ الانتهاء</span>
              <span className="text-sm font-bold text-foreground" dir="ltr">
                {sub.endsOn}
              </span>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
              <span className="text-muted-foreground block mb-1">الأيام المتبقية</span>
              <span className="text-sm font-bold text-foreground">
                {sub.daysLeft >= 0 ? `${sub.daysLeft} يومًا` : 'منتهي'}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>المدة المتبقية من الاشتراك</span>
              <span>
                {sub.daysLeft >= 0 ? `متبقي ${sub.daysLeft} يومًا حتى ${sub.endsOn}` : 'منتهي'}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width]"
                style={{ width: `${subProgress}%` }}
              />
            </div>
          </div>
        </section>
      )}

      {/* 2-Column Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Right/Main Column: Personal Info + Security */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Info Card */}
          <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-border/70 flex items-center gap-3 bg-muted/10">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-border/60">
                <User className="size-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">البيانات الشخصية والاتصال</h3>
                <p className="text-xs text-muted-foreground">
                  معلوماتك الشخصية التي تظهر في التقارير والمحاضر الرسمية
                </p>
              </div>
            </div>

            <form id="account-profile-form" onSubmit={handleSaveAccount} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-full-name"
                  className="block text-xs font-semibold text-foreground"
                >
                  الاسم الكامل <span className="text-destructive">*</span>
                </label>
                <input
                  id="profile-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-phone"
                    className="block text-xs font-semibold text-foreground"
                  >
                    رقم الهاتف الشخصي <span className="text-destructive">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <Phone
                      className="pointer-events-none absolute end-3 size-4 text-muted-foreground/60"
                      aria-hidden="true"
                    />
                    <div className="w-full [&_input]:pe-9 [&_input]:rounded-xl">
                      <OdooPhone value={phone} onChange={setPhone} placeholder="06XX XX XX XX" />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    البريد الإلكتروني
                  </label>
                  <div className="relative flex items-center">
                    <Mail
                      className="pointer-events-none absolute end-3 size-4 text-muted-foreground/60"
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      disabled
                      dir="ltr"
                      value={user.email}
                      className="w-full rounded-xl border border-border bg-muted/30 ps-3 pe-9 py-2.5 text-sm text-foreground text-end"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border/80 bg-muted/25 px-4 py-3 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] text-muted-foreground">
                    الصفة الوظيفية والدور في المنصة
                  </span>
                  <span className="text-sm font-bold text-foreground">
                    {user.role === 'ADMIN'
                      ? 'مدير النظام (ADMIN)'
                      : 'مستشار التوجيه والإرشاد المدرسي (ADVISER)'}
                  </span>
                </div>
                <Lock className="size-4 text-muted-foreground/60" aria-hidden="true" />
              </div>

              <button ref={saveButtonRef} type="submit" className="sr-only">
                حفظ
              </button>
            </form>
          </section>

          {/* Security & Password Card */}
          <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-border/70 flex items-center gap-3 bg-muted/10">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200/70">
                <KeyRound className="size-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">الأمان وكلمة المرور</h3>
                <p className="text-xs text-muted-foreground">
                  تحديث كلمة المرور الخاصة بحسابك بشكل دوري لحماية بيانات التلاميذ
                </p>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="p-6 space-y-4">
              {passwordError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                  {passwordError}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="current-password"
                  className="block text-xs font-semibold text-foreground"
                >
                  كلمة المرور الحالية
                </label>
                <div className="relative flex items-center">
                  <input
                    id="current-password"
                    type={showCurrentPw ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2.5 pe-10 text-sm text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    aria-label="إظهار أو إخفاء كلمة المرور الحالية"
                    className="absolute end-3 text-muted-foreground hover:text-foreground"
                  >
                    {showCurrentPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-semibold text-foreground"
                  >
                    كلمة المرور الجديدة
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="new-password"
                      type={showNewPw ? 'text' : 'password'}
                      required
                      minLength={8}
                      placeholder="8 أحرف على الأقل"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full rounded-xl border border-input bg-background px-3 py-2.5 pe-10 text-sm text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label="إظهار أو إخفاء كلمة المرور الجديدة"
                      className="absolute end-3 text-muted-foreground hover:text-foreground"
                    >
                      {showNewPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="confirm-password"
                    className="block text-xs font-semibold text-foreground"
                  >
                    تأكيد كلمة المرور الجديدة
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="confirm-password"
                      type={showConfirmPw ? 'text' : 'password'}
                      required
                      minLength={8}
                      placeholder="أعد كتابة كلمة المرور"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full rounded-xl border border-input bg-background px-3 py-2.5 pe-10 text-sm text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label="إظهار أو إخفاء تأكيد كلمة المرور"
                      className="absolute end-3 text-muted-foreground hover:text-foreground"
                    >
                      {showConfirmPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-[11px] text-muted-foreground">
                  8 أحرف على الأقل تتضمن حرفًا ورقمًا واحدًا على الأقل.
                </p>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-muted/40 px-4 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
                >
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  <span>{savingPassword ? 'جاري التحديث…' : 'تحديث كلمة المرور'}</span>
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Left/Side Column: Account Metadata + Establishment Shortcut */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-foreground">معلومات الحساب</h3>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">رقم المعرف</span>
                <span className="font-semibold text-foreground">#{user.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">حالة الحساب</span>
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                  مفعل
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">صلاحية تعديل السنوات السابقة</span>
                <span className="rounded-md bg-muted px-2 py-0.5 font-semibold text-muted-foreground">
                  {user.canEditPastYears ? 'مفعلة' : 'معطلة'}
                </span>
              </div>
            </div>
          </section>

          {user.role === 'ADVISER' && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-border/60">
                  <Building2 className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">إعدادات المؤسسة والطاقم</h3>
                  <p className="text-xs text-muted-foreground">
                    النظام التربوي، الشعار والختم، ودليل الطاقم
                  </p>
                </div>
              </div>
              <Link
                href="/establishment"
                className="inline-flex h-9 w-full items-center justify-center rounded-xl border border-border bg-background px-4 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
              >
                فتح إعدادات المؤسسة
              </Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
