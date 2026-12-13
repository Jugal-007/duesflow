import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Geist, Geist_Mono } from 'next/font/google';
import { BadgeIndianRupee } from 'lucide-react';
import { PlanSwitcher, WorkspaceProvider } from '@/components/PlanSwitcher';
import { TopNavLinks } from '@/components/TopNavLinks';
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
  colorScheme: 'dark',
  themeColor: '#05070e',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full dark antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#05070e] text-slate-100 selection:bg-emerald-500/25 selection:text-emerald-100">
        <div className="fintech-backdrop" aria-hidden="true" />
        <WorkspaceProvider>
          <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#05070e]/85 backdrop-blur-xl print:hidden">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-5">
                <Link
                  href="/"
                  className="group flex items-center gap-2.5 text-slate-100 transition-opacity hover:opacity-95"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/20 to-indigo-500/15 text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-transform duration-150 group-hover:scale-[1.03]">
                    <BadgeIndianRupee className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span className="flex flex-col leading-none">
                    <span className="text-sm font-semibold tracking-tight text-white">
                      DuesFlow
                    </span>
                    <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                      MSME Asset Engine
                    </span>
                  </span>
                </Link>

                <Suspense fallback={<div className="hidden h-9 w-80 lg:block" />}>
                  <TopNavLinks />
                </Suspense>
              </div>

              <PlanSwitcher />
            </div>

            <Suspense fallback={<div className="h-10 lg:hidden" />}>
              <TopNavLinks mobile />
            </Suspense>
          </header>

          <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6">
            {children}
          </main>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
