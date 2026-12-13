import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { WorkspaceProvider } from '@/components/PlanSwitcher';
import { AppShell } from '@/components/AppShell';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'DuesFlow — Programmable MSME Receivables & Cash-Flow Intelligence',
  description:
    'Turn static Indian MSME invoices into programmable, dispute-proof, self-enforcing financial assets with SHA-256 Delivery Handshakes and Section 37(2)(g) enforcement.',
};

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f5f7fa',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#f5f7fa] text-slate-900 selection:bg-emerald-500/20 selection:text-emerald-950">
        <div className="fintech-canvas" aria-hidden="true" />
        <WorkspaceProvider>
          <Suspense fallback={<div className="min-h-screen bg-[#f5f7fa]" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
