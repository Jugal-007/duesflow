'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BadgeCheck,
  BadgeIndianRupee,
  FileText,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { PlanSwitcher, useWorkspace } from '@/components/PlanSwitcher';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/invoices', label: 'Invoices', icon: FileText, exact: false },
  { href: '/cashflow', label: 'Cash-Flow', icon: Activity, exact: false },
  { href: '/buyers', label: 'Buyers', icon: Users, exact: false },
  { href: '/udyam', label: 'Udyam Guide', icon: ShieldCheck, exact: false },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { workspace } = useWorkspace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isPublicBuyerRoute = pathname.startsWith('/i/');

  // Public Buyer Smart Invoice Portal (/i/[token]): isolated zero-seller-nav checkout header
  if (isPublicBuyerRoute) {
    return (
      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md print:hidden">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <BadgeIndianRupee className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold tracking-tight text-slate-900">
                  {workspace.business_name}
                </p>
                <p className="text-[11px] text-slate-500">
                  Verified Smart Invoice &amp; Delivery Escrow
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {workspace.udyam_registered && (
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-700">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {workspace.udyam_number ?? 'UDYAM VERIFIED'}
                </span>
              )}
              <Link
                href="/"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                Seller Console
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-7 sm:px-6">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
      {/* Desktop Left Sidebar Rail (256px) */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-slate-200/90 bg-white/95 px-4 py-5 backdrop-blur-sm print:hidden">
        <div className="space-y-6">
          {/* Brand Lockup */}
          <Link href="/" className="group flex items-center gap-3 px-1">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm transition-transform duration-150 group-hover:scale-[1.03]">
              <BadgeIndianRupee className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="leading-none">
              <span className="block text-[15px] font-semibold tracking-tight text-slate-900">
                DuesFlow
              </span>
              <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                MSME Asset Engine
              </span>
            </div>
          </Link>

          {/* Workspace Identity Pill */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/90 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-slate-900">
                {workspace.business_name}
              </span>
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" title="Active workspace" />
            </div>
            <p className="mt-1 font-mono text-[11px] text-slate-500">
              {workspace.udyam_registered
                ? workspace.udyam_number ?? 'UDYAM-GJ-24-0018492'
                : 'Unregistered MSME'}
            </p>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-[background-color,color] duration-150 ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200/80 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-emerald-600' : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Demo Control Dock */}
        <div className="space-y-2.5 border-t border-slate-200 pt-4">
          <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Live Demo Controls
          </p>
          <PlanSwitcher compact />
        </div>
      </aside>

      {/* Mobile & Tablet Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md lg:hidden print:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <BadgeIndianRupee className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              DuesFlow
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="space-y-3 border-t border-slate-200 bg-white px-4 py-3">
            <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <PlanSwitcher />
          </div>
        )}
      </header>

      {/* Main Content Workspace */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
