import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { SkipLink } from '@/components/a11y/skip-link';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';

const bodyFont = localFont({
  src: [
    { path: './fonts/ibm-plex-sans-arabic-arabic-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/ibm-plex-sans-arabic-latin-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/ibm-plex-sans-arabic-arabic-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/ibm-plex-sans-arabic-latin-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/ibm-plex-sans-arabic-arabic-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/ibm-plex-sans-arabic-latin-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/ibm-plex-sans-arabic-arabic-700.woff2', weight: '700', style: 'normal' },
    { path: './fonts/ibm-plex-sans-arabic-latin-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-plex-arabic',
  display: 'swap',
});

const displayFont = localFont({
  src: [
    { path: './fonts/cairo-arabic-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/cairo-latin-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/cairo-arabic-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/cairo-latin-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/cairo-arabic-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/cairo-latin-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/cairo-arabic-700.woff2', weight: '700', style: 'normal' },
    { path: './fonts/cairo-latin-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-cairo',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'أوريٌاشاد 2',
  description: 'منصة مستشار التوجيه والإرشاد المدرسي',
};

/** Root layout: Arabic, right-to-left, for every page. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${bodyFont.variable} ${displayFont.variable}`}>
      <body className="font-sans">
        <SkipLink />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
