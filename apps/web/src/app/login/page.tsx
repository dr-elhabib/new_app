'use client';

import { ErrorCode, errorMessageAr } from '@oriachad/shared';
import { AlertCircle, Loader2, Mail } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useEffect, useRef, useState } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import { PasswordInput } from '@/components/auth/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiClientError } from '@/lib/api';
import { authService } from '@/services/auth.service';

function LoginForm() {
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(
    params.get('expired') === '1' ? errorMessageAr(ErrorCode.SESSION_EXPIRED) : null,
  );
  const [busy, setBusy] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const session = await authService.login({
        email: String(form.get('email') ?? ''),
        password: String(form.get('password') ?? ''),
        rememberMe: form.get('rememberMe') === 'on',
      });
      const target =
        session.user.status !== 'ACTIVE'
          ? '/pending'
          : session.user.role === 'ADMIN'
            ? '/admin'
            : '/';
      window.location.assign(target);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : errorMessageAr(ErrorCode.UNKNOWN));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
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

      <div className="space-y-1.5">
        <Label htmlFor="email">البريد الإلكتروني</Label>
        <div className="relative" dir="ltr">
          <Mail
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="email"
            name="email"
            type="email"
            dir="ltr"
            autoComplete="email"
            spellCheck={false}
            placeholder="name@example.dz"
            className="h-10 ps-9"
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">كلمة السر</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          className="h-10"
          required
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground/90 select-none">
        <input name="rememberMe" type="checkbox" className="size-4 rounded accent-primary" />
        تذكرني على هذا الجهاز
      </label>

      <Button type="submit" size="lg" className="w-full font-semibold" disabled={busy} aria-busy={busy}>
        {busy ? (
          <>
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            <span>جاري الدخول…</span>
          </>
        ) : (
          'دخول'
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground">
        ليس لديك حساب؟{' '}
        <Link
          href="/signup"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          إنشاء حساب جديد
        </Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      activeMode="login"
      title="تسجيل الدخول"
      subtitle="أدخل بيانات حسابك للمتابعة إلى المنصة"
    >
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
