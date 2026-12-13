'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  FileText,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/invoices', label: 'Invoices', icon: FileText, exact: false },
  { href: '/cashflow', label: 'Cash-Flow', icon: Activity, exact: false },
  { href: '/buyers', label: 'Buyers', icon: Users, exact: false },
  { href: '/udyam', label: 'Udyam Guide', icon: ShieldCheck, exact: false },
] as const;

export function TopNavLinks({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label={mobile ? 'Mobile navigation' : 'Primary navigation'}
      className={
        mobile
          ? 'flex items-center gap-1 overflow-x-auto border-t border-slate-800/70 px-4 py-2 lg:hidden'
          : 'hidden lg:flex items-center gap-1 rounded-xl border border-white/[0.07] bg-slate-900/70 p-1'
      }
    >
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
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-[background-color,color,box-shadow] duration-150 ${
              isActive
                ? 'bg-slate-100 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-100'
            }`}
          >
            <Icon
              className={`h-3.5 w-3.5 ${isActive ? 'text-slate-900' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
