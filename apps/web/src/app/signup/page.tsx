'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type SchoolType, signupSchema } from '@oriachad/shared';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch } from '@/lib/api';

interface EstablishmentOption {
  id: number;
  name: string;
  schoolType: SchoolType;
}

const selectClass =
  'h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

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
  const [selectedEstablishmentId, setSelectedEstablishmentId] = useState<number | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  useEffect(() => {
    apiFetch<string[]>('/establishments/wilayas')
      .then(setWilayas)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedWilaya) {
      setCommunes([]);
      setSelectedCommune('');
      return;
    }
    apiFetch<string[]>(`/establishments/communes?wilaya=${encodeURIComponent(selectedWilaya)}`)
      .then(setCommunes)
      .catch(() => {});
    setSelectedCommune('');
    setEstablishments([]);
    setSelectedEstablishmentId(null);
  }, [selectedWilaya]);

  useEffect(() => {
    if (!selectedWilaya || !selectedCommune) {
      setEstablishments([]);
      setSelectedEstablishmentId(null);
      return;
    }
    apiFetch<EstablishmentOption[]>(
      `/establishments?wilaya=${encodeURIComponent(selectedWilaya)}&commune=${encodeURIComponent(selectedCommune)}`,
    )
      .then(setEstablishments)
      .catch(() => {});
    setSelectedEstablishmentId(null);
  }, [selectedWilaya, selectedCommune]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const chosen = establishments.find((x) => x.id === selectedEstablishmentId);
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
      await apiFetch('/auth/sign-up', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      router.push('/pending');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل التسجيل');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="إنشاء حساب جديد" subtitle="سجّل بياناتك ثم اختر مؤسستك التعليمية">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <p
            role="alert"
            tabIndex={-1}
            ref={errorRef}
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {error}
          </p>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="fullName">الاسم واللقب</Label>
          <Input
            id="fullName"
            type="text"
            required
            autoComplete="name"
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
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            dir="ltr"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-email">البريد الإلكتروني</Label>
          <Input
            id="signup-email"
            type="email"
            required
            autoComplete="email"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-password">كلمة السر</Label>
          <Input
            id="signup-password"
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            dir="ltr"
          />
          <p className="mt-1 text-xs text-muted-foreground">8 أحرف على الأقل، تشمل حرفاً ورقماً</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wilaya">الولاية</Label>
          <select
            id="wilaya"
            value={selectedWilaya}
            onChange={(e) => setSelectedWilaya(e.target.value)}
            className={selectClass}
          >
            <option value="">-- اختر الولاية --</option>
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
            disabled={!selectedWilaya}
            value={selectedCommune}
            onChange={(e) => setSelectedCommune(e.target.value)}
            className={selectClass}
          >
            <option value="">-- اختر البلدية --</option>
            {communes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="establishment">المؤسسة التعليمية</Label>
          <select
            id="establishment"
            disabled={!selectedCommune}
            value={selectedEstablishmentId ?? ''}
            onChange={(e) => setSelectedEstablishmentId(Number(e.target.value) || null)}
            className={selectClass}
          >
            <option value="">-- اختر المؤسسة --</option>
            {establishments.map((est) => (
              <option key={est.id} value={est.id}>
                {est.name} ({est.schoolType})
              </option>
            ))}
          </select>
        </div>

        <Button type="submit" className="mt-2 w-full" disabled={loading} aria-busy={loading}>
          {loading ? 'جاري التسجيل…' : 'تسجيل حساب'}
        </Button>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          لديك حساب بالفعل؟{' '}
          <Link href="/login" className="text-primary underline underline-offset-4">
            تسجيل الدخول
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
