'use client';

import { ErrorCode, errorMessageAr, type SessionInfo } from '@oriachad/shared';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useEffect, useRef, useState } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiClientError, apiFetch } from '@/lib/api';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(
    params.get('expired') === '1' ? errorMessageAr(ErrorCode.SESSION_EXPIRED) : null,
  );
  const [busy, setBusy] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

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
        <Label htmlFor="email">البريد الإلكتروني</Label>
        <Input
          id="email"
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          spellCheck={false}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">كلمة السر</Label>
        <Input
          id="password"
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          required
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input name="rememberMe" type="checkbox" className="accent-primary" />
        تذكرني على هذا الجهاز
      </label>
      <Button type="submit" className="w-full" disabled={busy} aria-busy={busy}>
        {busy ? 'دخول…' : 'دخول'}
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell title="تسجيل الدخول" subtitle="أدخل بيانات حسابك للمتابعة">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
