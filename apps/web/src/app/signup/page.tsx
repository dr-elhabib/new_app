'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type SchoolType, signupSchema } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

interface EstablishmentOption {
  id: number;
  name: string;
  schoolType: SchoolType;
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
  const [selectedEstablishmentId, setSelectedEstablishmentId] = useState<number | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-6 text-center text-2xl font-bold text-brand">إنشاء حساب جديد</h1>
      <form onSubmit={handleSubmit} className="space-y-4 rounded-lg bg-white p-6 shadow">
        {error && <div className="rounded bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">الاسم واللقب</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">رقم الهاتف</label>
          <input
            type="tel"
            required
            placeholder="0551234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-slate-900"
            dir="ltr"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">البريد الإلكتروني</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-slate-900"
            dir="ltr"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">كلمة السر</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-slate-900"
            dir="ltr"
          />
          <p className="mt-1 text-xs text-slate-500">8 أحرف على الأقل، تشمل حرفاً ورقماً</p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">الولاية</label>
          <select
            value={selectedWilaya}
            onChange={(e) => setSelectedWilaya(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-slate-900"
          >
            <option value="">-- اختر الولاية --</option>
            {wilayas.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">البلدية</label>
          <select
            disabled={!selectedWilaya}
            value={selectedCommune}
            onChange={(e) => setSelectedCommune(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-slate-900 disabled:opacity-50"
          >
            <option value="">-- اختر البلدية --</option>
            {communes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">المؤسسة التعليمية</label>
          <select
            disabled={!selectedCommune}
            value={selectedEstablishmentId ?? ''}
            onChange={(e) => setSelectedEstablishmentId(Number(e.target.value) || null)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-slate-900 disabled:opacity-50"
          >
            <option value="">-- اختر المؤسسة --</option>
            {establishments.map((est) => (
              <option key={est.id} value={est.id}>
                {est.name} ({est.schoolType})
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded bg-brand py-2.5 font-medium text-white hover:bg-brand-dark disabled:opacity-50"
        >
          {loading ? 'جاري التسجيل...' : 'تسجيل حساب'}
        </button>

        <p className="mt-4 text-center text-sm text-slate-600">
          لديك حساب بالفعل؟{' '}
          <Link href="/login" className="text-brand underline">
            تسجيل الدخول
          </Link>
        </p>
      </form>
    </main>
  );
}
