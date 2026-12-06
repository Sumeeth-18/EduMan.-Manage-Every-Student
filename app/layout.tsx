import type { Metadata, Viewport } from 'next';
import { Inter, Calistoga, Space_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const calistoga = Calistoga({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-calistoga',
  display: 'swap',
});

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#204E72',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'EduMan. — Manage Every Student',
  description:
    'Multi-institute Education Management Platform (ERP & LMS) for tutors, coaching centres, and educational organisations.',
  openGraph: {
    title: 'EduMan. — Manage Every Student',
    description:
      'Multi-institute Education Management Platform (ERP & LMS) for tutors, coaching centres, and educational organisations.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'EduMan. — Manage Every Student',
    description:
      'Multi-institute Education Management Platform (ERP & LMS) for tutors, coaching centres, and educational organisations.',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'EduMan.',
  },
  icons: {
    icon: '/pwa-192x192.png',
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${calistoga.variable} ${spaceMono.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
