import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Goossens Heftrucks — Social Hub',
  description:
    'Centraal publicatieplatform voor LinkedIn, Facebook en Instagram — Goossens Heftrucks BV, Lochristi.',
  icons: {
    icon: '/brand/goossens-icon.jpg',
  },
  other: {
    google: 'notranslate',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nl-BE" translate="no" className="notranslate" suppressHydrationWarning>
      <body className={plusJakarta.className} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
