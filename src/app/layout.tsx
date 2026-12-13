import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Geist, Geist_Mono } from 'next/font/google';
import {
  Activity,
  BadgeIndianRupee,
  FileText,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { PlanSwitcher, WorkspaceProvider } from '@/components/PlanSwitcher';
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
  themeColor: '#090d16',
};

const NAV_LINKS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/invoices', label: 'Invoices', icon: FileText },
  { href: '/cashflow', label: 'Cash-Flow', icon: Activity },
  { href: '/buyers', label: 'Buyers', icon: Users },
  { href: '/udyam', label: 'Udyam Guide', icon: ShieldCheck },
] as const;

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
      <body className="min-h-full flex flex-col bg-[#090d16] text-slate-100 selection:bg-indigo-500/30 selection:text-indigo-200">
        <WorkspaceProvider>
          <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md print:hidden">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-6">
                <Link
                  href="/"
                  className="flex items-center gap-2.5 text-slate-100 transition-opacity hover:opacity-90"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-500/40 bg-indigo-500/15 text-indigo-400">
                    <BadgeIndianRupee className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="flex flex-col leading-none">
                    <span className="text-sm font-semibold tracking-tight">
                      DuesFlow
                    </span>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      MSME Asset Engine
                    </span>
                  </span>
                </Link>

                <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
                  {NAV_LINKS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800/80 hover:text-white"
                      >
                        <Icon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <PlanSwitcher />
            </div>

            {/* Mobile horizontal navigation strip */}
            <nav
              aria-label="Mobile navigation"
              className="flex items-center gap-1 overflow-x-auto border-t border-slate-800/60 px-4 py-2 md:hidden"
            >
              {NAV_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                  >
                    <Icon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
            {children}
          </main>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
