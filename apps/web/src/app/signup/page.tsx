'use client';

import { type EstablishmentOption, SchoolType, signupSchema } from '@oriachad/shared';
import { AlertCircle, Building2, Check, Circle, Loader2, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import { PasswordInput } from '@/components/auth/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authService } from '@/services/auth.service';
import { establishmentsService } from '@/services/establishments.service';

const selectClass =
  'h-10 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:border-ring disabled:cursor-not-allowed disabled:bg-muted/50 disabled:opacity-60';

const SCHOOL_TYPE_LABELS: Record<SchoolType, string> = {
  [SchoolType.PRIMARY]: 'ابتدائي',
  [SchoolType.MIDDLE]: 'متوسط',
  [SchoolType.SECONDARY]: 'ثانوي',
};

function PasswordRequirements({ password }: { password: string }) {
  const rules = [
    { label: '8 أحرف على الأقل', met: password.length >= 8 },
    { label: 'حرف واحد على الأقل', met: /[A-Za-z]/.test(password) },
    { label: 'رقم واحد على الأقل', met: /\d/.test(password) },
  ];

  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="شروط كلمة السر">
      {rules.map((rule) => (
        <li
          key={rule.label}
          className={
            rule.met
              ? 'flex items-center gap-1 font-medium text-emerald-700'
              : 'flex items-center gap-1 text-muted-foreground'
          }
        >
          {rule.met ? (
            <Check aria-hidden="true" className="size-3.5" />
          ) : (
            <Circle aria-hidden="true" className="size-2.5" />
          )}
          <span>{rule.label}</span>
        </li>
      ))}
    </ul>
  );
}

export default function SignupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [wilayas, setWilayas] = useState<string[]>([]);
  const [selectedWilaya, setSelectedWilaya] = useState('');
  const [communes, setCommunes] = useState<string[]>([]);
  const [selectedCommune, setSelectedCommune] = useState('');
  const [establishments, setEstablishments] = useState<EstablishmentOption[]>([]);
  const [selectedSchoolType, setSelectedSchoolType] = useState<SchoolType | ''>('');
  const [selectedEstablishmentId, setSelectedEstablishmentId] = useState<number | null>(null);

  const [loadingWilayas, setLoadingWilayas] = useState(true);
  const [loadingCommunes, setLoadingCommunes] = useState(false);
  const [loadingEstablishments, setLoadingEstablishments] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  useEffect(() => {
    let active = true;
    setLoadingWilayas(true);
    setLookupError(null);
    establishmentsService
      .wilayas()
      .then((list) => {
        if (active) setWilayas(list);
      })
      .catch(() => {
        if (active) setLookupError('تعذر تحميل قائمة الولايات، يرجى المحاولة لاحقاً');
      })
      .finally(() => {
        if (active) setLoadingWilayas(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedWilaya) {
      setCommunes([]);
      setSelectedCommune('');
      setEstablishments([]);
      setSelectedEstablishmentId(null);
      return;
    }
    let active = true;
    setLoadingCommunes(true);
    setLookupError(null);
    setSelectedCommune('');
    setEstablishments([]);
    setSelectedEstablishmentId(null);
    establishmentsService
      .communes(selectedWilaya)
      .then((list) => {
        if (active) setCommunes(list);
      })
      .catch(() => {
        if (active) setLookupError('تعذر تحميل قائمة البلديات');
      })
      .finally(() => {
        if (active) setLoadingCommunes(false);
      });
    return () => {
      active = false;
    };
  }, [selectedWilaya]);

  useEffect(() => {
    if (!selectedWilaya || !selectedCommune) {
      setEstablishments([]);
      setSelectedEstablishmentId(null);
      return;
    }
    let active = true;
    setLoadingEstablishments(true);
    setLookupError(null);
    setSelectedEstablishmentId(null);
    establishmentsService
      .list(selectedWilaya, selectedCommune)
      .then((list) => {
        if (active) setEstablishments(list);
      })
      .catch(() => {
        if (active) setLookupError('تعذر تحميل قائمة المؤسسات التعليمية');
      })
      .finally(() => {
        if (active) setLoadingEstablishments(false);
      });
    return () => {
      active = false;
    };
  }, [selectedWilaya, selectedCommune]);

  const filteredEstablishments = useMemo(
    () =>
      selectedSchoolType
        ? establishments.filter((est) => est.schoolType === selectedSchoolType)
        : establishments,
    [establishments, selectedSchoolType],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const chosen = filteredEstablishments.find((x) => x.id === selectedEstablishmentId);
    if (!chosen) {
      setError('يرجى اختيار المؤسسة التعليمية');
      return;
    }

    const payload = {
      fullName,
      phone,
      email,
      password,
      establishmentId: chosen.id,
      schoolType: chosen.schoolType,
    };

    const parseResult = signupSchema.safeParse(payload);
    if (!parseResult.success) {
      const firstError = parseResult.error.errors[0]?.message;
      setError(firstError ?? 'تحقق من البيانات المدخلة');
      return;
    }

    setLoading(true);
    try {
      await authService.signUp(payload);
      router.push('/pending');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل التسجيل');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      activeMode="signup"
      wide
      title="إنشاء حساب جديد"
      subtitle="سجّل بياناتك ثم اختر مؤسستك التعليمية"
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            tabIndex={-1}
            ref={errorRef}
            className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <section className="space-y-3.5" aria-labelledby="personal-info-heading">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <User aria-hidden="true" className="size-3.5" />
            <h2 id="personal-info-heading">البيانات الشخصية والحساب</h2>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">الاسم واللقب</Label>
              <Input
                id="fullName"
                type="text"
                required
                autoComplete="name"
                placeholder="مثال: أمينة بن علي"
                className="h-10"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">رقم الهاتف</Label>
              <Input
                id="phone"
                type="tel"
                required
                autoComplete="tel"
                placeholder="0551234567"
                className="h-10"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                dir="ltr"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-email">البريد الإلكتروني</Label>
            <Input
              id="signup-email"
              type="email"
              required
              autoComplete="email"
              spellCheck={false}
              placeholder="name@example.dz"
              className="h-10"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              dir="ltr"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-password">كلمة السر</Label>
            <PasswordInput
              id="signup-password"
              required
              autoComplete="new-password"
              className="h-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <PasswordRequirements password={password} />
          </div>
        </section>

        <section
          className="space-y-3.5 border-t border-border/70 pt-4"
          aria-labelledby="establishment-info-heading"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Building2 aria-hidden="true" className="size-3.5" />
            <h2 id="establishment-info-heading">بيانات المؤسسة التعليمية</h2>
          </div>

          {lookupError && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {lookupError}
            </p>
          )}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="wilaya">الولاية</Label>
              <select
                id="wilaya"
                disabled={loadingWilayas}
                value={selectedWilaya}
                onChange={(e) => setSelectedWilaya(e.target.value)}
                className={selectClass}
              >
                <option value="">
                  {loadingWilayas ? 'جاري تحميل الولايات…' : '-- اختر الولاية --'}
                </option>
                {wilayas.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="commune">البلدية</Label>
              <select
                id="commune"
                disabled={!selectedWilaya || loadingCommunes}
                value={selectedCommune}
                onChange={(e) => setSelectedCommune(e.target.value)}
                className={selectClass}
              >
                <option value="">
                  {loadingCommunes ? 'جاري تحميل البلديات…' : '-- اختر البلدية --'}
                </option>
                {communes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="schoolType">نوع المؤسسة</Label>
              <select
                id="schoolType"
                value={selectedSchoolType}
                onChange={(e) => {
                  setSelectedSchoolType(e.target.value as SchoolType | '');
                  setSelectedEstablishmentId(null);
                }}
                className={selectClass}
              >
                <option value="">-- جميع الأطوار --</option>
                {(Object.entries(SCHOOL_TYPE_LABELS) as [SchoolType, string][]).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="establishment">المؤسسة التعليمية</Label>
              <select
                id="establishment"
                disabled={!selectedCommune || loadingEstablishments}
                value={selectedEstablishmentId ?? ''}
                onChange={(e) => setSelectedEstablishmentId(Number(e.target.value) || null)}
                className={selectClass}
              >
                <option value="">
                  {loadingEstablishments ? 'جاري تحميل المؤسسات…' : '-- اختر المؤسسة --'}
                </option>
                {filteredEstablishments.map((est) => (
                  <option key={est.id} value={est.id}>
                    {est.name} ({SCHOOL_TYPE_LABELS[est.schoolType]})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <Button
          type="submit"
          size="lg"
          className="mt-2 w-full font-semibold"
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? (
            <>
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              <span>جاري التسجيل…</span>
            </>
          ) : (
            'تسجيل حساب'
          )}
        </Button>

        <p className="pt-1 text-center text-sm text-muted-foreground">
          لديك حساب بالفعل؟{' '}
          <Link
            href="/login"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            تسجيل الدخول
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
