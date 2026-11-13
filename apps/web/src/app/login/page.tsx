'use client';

import { ErrorCode, errorMessageAr, type SessionInfo } from '@oriachad/shared';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useState } from 'react';
import { ApiClientError, apiFetch } from '@/lib/api';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(
    params.get('expired') === '1' ? errorMessageAr(ErrorCode.SESSION_EXPIRED) : null,
  );
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const session = await apiFetch<SessionInfo>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: String(form.get('email') ?? ''),
          password: String(form.get('password') ?? ''),
          rememberMe: form.get('rememberMe') === 'on',
        }),
      });
      router.replace(session.user.status === 'ACTIVE' ? '/' : '/pending');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : errorMessageAr(ErrorCode.UNKNOWN));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-medium">البريد الإلكتروني</span>
        <input
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          required
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-start"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">كلمة السر</span>
        <input
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          required
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-start"
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input name="rememberMe" type="checkbox" />
        تذكرني على هذا الجهاز
      </label>
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-md bg-brand px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {busy ? '...' : 'دخول'}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-screen items-center justify-center bg-slate-50 px-4"
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="mb-6 text-center text-2xl font-bold text-brand">تسجيل الدخول</h1>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
