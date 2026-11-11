import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'أوريٌاشاد 2',
  description: 'منصة مستشار التوجيه والإرشاد المدرسي',
};

/** Root layout: Arabic, right-to-left, for every page. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="font-sans">{children}</body>
    </html>
  );
}
