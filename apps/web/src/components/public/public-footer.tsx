'use client';

import { ArrowUp, Mail, Phone } from 'lucide-react';
import Link from 'next/link';

export function PublicFooter() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative overflow-hidden bg-primary text-primary-foreground">
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
          <div className="space-y-4">
            <Link
              href="/"
              className="inline-flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/12 ring-1 ring-primary-foreground/20">
                <img
                  src="/images/logo-image.png"
                  alt=""
                  aria-hidden="true"
                  width={28}
                  height={28}
                  className="size-7 object-contain"
                />
              </span>
              <span translate="no" className="font-display text-2xl font-bold tracking-tight">
                أوريٌاشاد
              </span>
            </Link>
            <p className="max-w-xs text-sm leading-7 text-primary-foreground/75">
              مشروع موقع إلكتروني للإرشاد التربوي، منجز من طرف نخبة من المبرمجين الجزائريين، يعنى
              برقمنة نشاطات مستشار التوجيه المدرسي والمهني في الجزائر.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-base font-bold">روابط سريعة</h2>
            <ul className="space-y-2.5 text-sm text-primary-foreground/75">
              <li>
                <Link href="/" className="transition-colors hover:text-primary-foreground">
                  الرئيسية
                </Link>
              </li>
              <li>
                <Link href="/features" className="transition-colors hover:text-primary-foreground">
                  الميزات
                </Link>
              </li>
              <li>
                <Link
                  href="/subscription"
                  className="transition-colors hover:text-primary-foreground"
                >
                  الإشتراك
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="transition-colors hover:text-primary-foreground">
                  الخصوصية
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-base font-bold">الدعم</h2>
            <ul className="space-y-2.5 text-sm text-primary-foreground/75">
              <li>
                <Link href="/guide" className="transition-colors hover:text-primary-foreground">
                  المساعدة والأسئلة الشائعة
                </Link>
              </li>
              <li>
                <Link href="/outputs" className="transition-colors hover:text-primary-foreground">
                  مخرجات التطبيق
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition-colors hover:text-primary-foreground">
                  تسجيل الدخول
                </Link>
              </li>
              <li>
                <Link href="/signup" className="transition-colors hover:text-primary-foreground">
                  إنشاء حساب جديد
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-base font-bold">اتصل بنا</h2>
            <ul className="space-y-3 text-sm text-primary-foreground/80">
              <li className="flex items-center gap-2.5">
                <Phone aria-hidden="true" className="size-4 shrink-0 text-emerald-300" />
                <a
                  href="tel:+213782828484"
                  dir="ltr"
                  className="transition-colors hover:text-primary-foreground"
                >
                  +213 782 828 484
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail aria-hidden="true" className="size-4 shrink-0 text-emerald-300" />
                <a
                  href="mailto:support@oriached.com"
                  className="transition-colors hover:text-primary-foreground"
                >
                  support@oriached.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-primary-foreground/15 pt-6 text-xs text-primary-foreground/65 sm:flex-row">
          <p>© {new Date().getFullYear()} ORIACHED. جميع الحقوق محفوظة.</p>
          <div className="flex items-center gap-4">
            <span>
              تطوير{' '}
              <a
                href="https://www.facebook.com/PajiniWeb/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary-foreground hover:underline"
              >
                PajiniWeb
              </a>
            </span>
            <button
              type="button"
              onClick={scrollToTop}
              aria-label="العودة للأعلى"
              className="inline-flex size-9 items-center justify-center rounded-lg bg-primary-foreground/10 text-primary-foreground transition-colors hover:bg-primary-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
            >
              <ArrowUp aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
