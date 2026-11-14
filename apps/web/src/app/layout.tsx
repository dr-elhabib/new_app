import { Cairo, IBM_Plex_Sans_Arabic } from 'next/font/google';
import type { Metadata } from 'next';
import { SkipLink } from '@/components/a11y/skip-link';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';

const bodyFont = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-arabic',
  display: 'swap',
});

const displayFont = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['600', '700'],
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
