'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  MailCheck,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  calculate37_2_gImpact,
  calculateCashFlowForecast,
  formatINR,
} from '@/lib/finance';
import { canAccess } from '@/lib/gates';
import type { Expense, InvoiceWithRelations } from '@/types/database';
import { useWorkspace } from '@/components/PlanSwitcher';
import { UpgradeGate } from '@/components/UpgradeGate';

export interface OverviewClientProps {
  initialInvoices: InvoiceWithRelations[];
  initialExpenses: Expense[];
  isFallback: boolean;
}

function getStatusPill(status: InvoiceWithRelations['status']) {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        dot: 'bg-emerald-600',
        classes: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      };
    case 'overdue':
      return {
        label: 'Overdue',
        dot: 'bg-rose-600',
        classes: 'border-rose-200 bg-rose-50 text-rose-700',
      };
    case 'partially_paid':
      return {
        label: 'Partial',
        dot: 'bg-amber-500',
        classes: 'border-amber-200 bg-amber-50 text-amber-800',
      };
    default:
      return {
        label: 'Pending',
        dot: 'bg-indigo-600',
        classes: 'border-indigo-200 bg-indigo-50 text-indigo-700',
      };
  }
}

export function OverviewClient({
  initialInvoices,
  initialExpenses,
  isFallback,
}: OverviewClientProps) {
  const { workspace } = useWorkspace();
  const [invoices, setInvoices] = useState<InvoiceWithRelations[]>(initialInvoices);
  const [isTriggeringCycle, setIsTriggeringCycle] = useState(false);
  const [cycleStatus, setCycleStatus] = useState<string | null>(null);
  const [cycleError, setCycleError] = useState<string | null>(null);
  const [showUpgradeGate, setShowUpgradeGate] = useState(false);

  const metrics = useMemo(() => {
    let totalPending = 0;
    let overdueAmount = 0;
    let paidThisMonth = 0;
    let totalVolume = 0;

    for (const inv of invoices) {
      totalVolume += inv.amount;
      const unpaid = Math.max(0, inv.amount - inv.paid_amount);
      if (inv.status === 'paid') {
        paidThisMonth += inv.paid_amount || inv.amount;
      } else {
        totalPending += unpaid;
        if (inv.status === 'overdue') {
          overdueAmount += unpaid;
        }
      }
    }

    const normalPending = Math.max(0, totalPending - overdueAmount);
    const safeVolume = Math.max(1, totalVolume);

    const forecast = calculateCashFlowForecast({
      currentCashBalance: workspace.current_cash_balance,
      invoices,
      expenses: initialExpenses,
    });

    const overdueTaxImpact = calculate37_2_gImpact({
      amount: overdueAmount,
      paidAmount: 0,
      udyamRegistered: workspace.udyam_registered,
    });

    return {
      totalPending,
      normalPending,
      overdueAmount,
      paidThisMonth,
      totalVolume,
      paidPct: Math.round((paidThisMonth / safeVolume) * 100),
      pendingPct: Math.round((normalPending / safeVolume) * 100),
      overduePct: Math.round((overdueAmount / safeVolume) * 100),
      forecast,
      overdueTaxImpact,
    };
  }, [initialExpenses, invoices, workspace.current_cash_balance, workspace.udyam_registered]);

  const handleRunReminderCycle = async () => {
    if (!canAccess('automated_reminders', workspace)) {
      setShowUpgradeGate(true);
      return;
    }

    const candidate =
      invoices.find((inv) => inv.status === 'overdue') ??
      invoices.find((inv) => inv.status === 'pending' || inv.status === 'partially_paid');

    if (!candidate) {
      setCycleStatus('All invoices are settled — no reminder emails required.');
      return;
    }

    const stage =
      candidate.status === 'overdue'
        ? workspace.udyam_registered
          ? 'overdue_37_2_g'
          : 'due_smart_link'
        : 'pre_due';

    const recipientEmail = candidate.buyer?.email ?? 'accounts@buyer.in';

    setIsTriggeringCycle(true);
    setCycleStatus(null);
    setCycleError(null);

    try {
      const res = await fetch('/api/reminders/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: candidate.id,
          stage,
          recipientEmail,
          plan: workspace.plan,
          udyamRegistered: workspace.udyam_registered,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        emailSent?: boolean;
        log?: InvoiceWithRelations['reminder_logs'][number];
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setCycleError(data.error ?? 'Failed to execute scheduled email cycle.');
        return;
      }

      if (data.log) {
        setInvoices((prev) =>
          prev.map((inv) =>
            inv.id === candidate.id
              ? { ...inv, reminder_logs: [...inv.reminder_logs, data.log!] }
              : inv
          )
        );
      }

      setCycleStatus(
        data.emailSent
          ? `Dispatched ${stage.replaceAll('_', ' ')} email for ${candidate.invoice_no}.`
          : `Evaluated ${candidate.invoice_no} (${stage.replaceAll('_', ' ')}) and appended audit log.`
      );
    } catch {
      setCycleError('Network error while triggering scheduled email cycle.');
    } finally {
      setIsTriggeringCycle(false);
    }
  };

  const crunch = metrics.forecast.crunchAlert;
  const demoPortalToken =
    invoices.find((i) => !i.delivery_handshake && i.status !== 'paid')?.public_token ??
    invoices[0]?.public_token ??
    'tok-inv-2026-103-narmada';

  return (
    <div className="animate-fade-up space-y-6 pb-10">
      {/* Asymmetric Hero Bento */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="card-surface flex flex-col justify-between gap-5 p-6 lg:col-span-8">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                <span className="pulse-ring h-2 w-2 rounded-full bg-emerald-600 text-emerald-600" aria-hidden="true" />
                {workspace.business_name}
              </span>
              {workspace.udyam_registered ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-700">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {workspace.udyam_number ?? 'UDYAM VERIFIED'}
                </span>
              ) : (
                <Link
                  href="/udyam"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Unregistered — Verify Udyam
                </Link>
              )}
              {isFallback && (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] text-slate-600">
                  Demo Fallback
                </span>
              )}
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Receivables &amp; Cash-Flow Command
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
              Turn static B2B invoices into dispute-proof financial assets with SHA-256 delivery proofs, delay-adjusted liquidity forecasting, and Section 37(2)(g) tax enforcement.
            </p>
          </div>

          {/* Receivables Composition Bar */}
          <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-slate-50/80 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Receivables Composition</span>
              <span className="text-slate-500">
                Total Volume:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {formatINR(metrics.totalVolume)}
                </strong>
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="progress-fill bg-emerald-600"
                style={{ width: `${metrics.paidPct}%` }}
                title={`Paid: ${formatINR(metrics.paidThisMonth)}`}
              />
              <div
                className="progress-fill bg-indigo-600"
                style={{ width: `${metrics.pendingPct}%` }}
                title={`Pending: ${formatINR(metrics.normalPending)}`}
              />
              <div
                className="progress-fill bg-rose-600"
                style={{ width: `${metrics.overduePct}%` }}
                title={`Overdue: ${formatINR(metrics.overdueAmount)}`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="pulse-ring h-2 w-2 rounded-full bg-emerald-600 text-emerald-600" aria-hidden="true" />
                Paid ({metrics.paidPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-600" aria-hidden="true" />
                Pending ({metrics.pendingPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-600" aria-hidden="true" />
                Overdue ({metrics.overduePct}%)
              </span>
            </div>
          </div>
        </div>

        {/* Right Enforcement Action Card */}
        <div className="bezel-outer lg:col-span-4">
          <div className="bezel-inner flex h-full flex-col justify-between gap-5 p-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Automation &amp; Demo Shortcuts
              </span>
              <h2 className="mt-2.5 text-base font-semibold tracking-tight text-slate-900">
                Enforce Overdue Receivables
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Dispatch a staged compliance email via Resend or jump directly into the buyer Smart Invoice checkout.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={isTriggeringCycle}
                onClick={() => void handleRunReminderCycle()}
                className={`btn-lift group flex min-h-[46px] w-full items-center justify-between rounded-full bg-indigo-600 pl-4 pr-1.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 cursor-pointer disabled:opacity-60 ${
                  isTriggeringCycle ? 'btn-loading' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {isTriggeringCycle ? (
                    <Loader2 className="h-4 w-4 spin-fast" aria-hidden="true" />
                  ) : (
                    <MailCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {isTriggeringCycle ? 'Evaluating Dues...' : 'Trigger Scheduled Email Cycle'}
                  </span>
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 transition-transform duration-150 group-hover:translate-x-0.5">
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={`/i/${demoPortalToken}`}
                  className="btn-tactile inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <span>Buyer Demo</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/invoices"
                  className="btn-tactile inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>All Invoices</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {cycleStatus && (
        <div
          role="status"
          aria-live="polite"
          className="toast-enter flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{cycleStatus}</span>
        </div>
      )}

      {cycleError && (
        <div
          role="alert"
          aria-live="polite"
          className="toast-enter flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{cycleError}</span>
        </div>
      )}

      {/* 4 KPI Cards */}
      <section aria-label="Key financial metrics" className="stagger-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface card-hover flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Pending</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4">
            <p className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-[28px]">
              {formatINR(metrics.totalPending)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across {invoices.filter((i) => i.status !== 'paid').length} open invoices
            </p>
          </div>
        </div>

        <div className="card-surface card-hover flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Overdue Exposure</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4">
            <p className="font-mono text-2xl font-bold tracking-tight text-rose-600 tabular-nums sm:text-[28px]">
              {formatINR(metrics.overdueAmount)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {workspace.udyam_registered
                ? `Buyer 37(2)(g) tax hit: ${formatINR(metrics.overdueTaxImpact.estimatedBuyerTaxHit)}`
                : 'Verify Udyam for Sec 37(2)(g)'}
            </p>
          </div>
        </div>

        <div className="card-surface card-hover flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Collected</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4">
            <p className="font-mono text-2xl font-bold tracking-tight text-emerald-600 tabular-nums sm:text-[28px]">
              {formatINR(metrics.paidThisMonth)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Cash on hand:{' '}
              <span className="font-mono font-medium text-slate-700">
                {formatINR(workspace.current_cash_balance)}
              </span>
            </p>
          </div>
        </div>

        <div className="card-surface card-hover flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">30-Day Runway</span>
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                crunch ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              {crunch ? (
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </span>
          </div>
          <div className="mt-4">
            <p
              className={`font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-[28px] ${
                crunch ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {crunch ? `-${formatINR(crunch.shortfallAmount)}` : formatINR(metrics.forecast.endingBalance)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {crunch
                ? `Crunch on ${crunch.label} (${crunch.triggerExpense ?? 'Expenses'})`
                : 'Healthy 30-day projection'}
            </p>
          </div>
        </div>
      </section>

      {/* Delay-Adjusted Cash-Crunch Early Warning Strip */}
      {crunch && (
        <section
          aria-label="Delay-adjusted liquidity warning"
          className="card-surface flex flex-col justify-between gap-4 border-l-4 border-l-rose-600 p-5 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Projected Cash Crunch of {formatINR(crunch.shortfallAmount)} on {crunch.label}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700">
                  <span className="pulse-ring h-1.5 w-1.5 rounded-full bg-rose-600 text-rose-600" aria-hidden="true" />
                  DAY {crunch.day} ALERT
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {crunch.culpritInvoice
                  ? `${crunch.culpritInvoice.buyerName}'s ${crunch.culpritInvoice.invoiceNo} (${formatINR(crunch.culpritInvoice.amount)}) averages +${crunch.culpritInvoice.avgDelayDays}d late, shifting arrival to ${crunch.culpritInvoice.expectedArrivalDate} past ${crunch.triggerExpense ?? 'scheduled outflows'}.`
                  : `Scheduled outflows exceed current cash balance of ${formatINR(workspace.current_cash_balance)}.`}
              </p>
            </div>
          </div>

          <Link
            href="/cashflow"
            className="btn-tactile inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <span>Inspect 30-Day Runway</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* Active MSME Receivables Table */}
      <section className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="recent-invoices-heading" className="text-base font-semibold text-slate-900">
              Active MSME Receivables
            </h2>
            <p className="text-xs text-slate-500">
              Direct access to Buyer Smart Links, SHA-256 Delivery Handshakes, and Samadhaan Legal Packets.
            </p>
          </div>
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
          >
            <span>Manage all</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="recent-invoices-heading"
          className="overflow-x-auto"
        >
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-6 py-3.5">Invoice</th>
                <th scope="col" className="px-4 py-3.5">Buyer</th>
                <th scope="col" className="px-4 py-3.5 text-right">Amount</th>
                <th scope="col" className="px-4 py-3.5">Due Date</th>
                <th scope="col" className="px-4 py-3.5">Status</th>
                <th scope="col" className="px-4 py-3.5">Handshake</th>
                <th scope="col" className="px-6 py-3.5 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => {
                const pill = getStatusPill(inv.status);
                return (
                  <tr key={inv.id} className="row-interactive">
                    <th scope="row" className="px-6 py-4 font-mono font-semibold text-slate-900">
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="hover:text-emerald-700 hover:underline"
                      >
                        {inv.invoice_no}
                      </Link>
                    </th>
                    <td className="px-4 py-4">
                      <div className="font-medium text-slate-900">
                        {inv.buyer?.name ?? 'Buyer'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Avg delay:{' '}
                        <span className="font-mono text-slate-700">
                          {inv.buyer
                            ? `${inv.buyer.avg_delay_days > 0 ? `+${inv.buyer.avg_delay_days}` : inv.buyer.avg_delay_days}d`
                            : '0d'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(inv.amount)}
                    </td>
                    <td className="px-4 py-4 font-mono text-slate-600">
                      {inv.due_date}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pill.classes}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${pill.dot}`} aria-hidden="true" />
                        {pill.label}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      {inv.delivery_handshake ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          SHA-256
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-500">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Link
                          href={`/i/${inv.public_token}`}
                          className="btn-tactile inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <span>Smart Link</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                        <Link
                          href={`/invoices/${inv.id}/samadhaan`}
                          className="btn-tactile inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Scale className="h-3 w-3 text-slate-500" aria-hidden="true" />
                          <span>Samadhaan</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <UpgradeGate
        feature="automated_reminders"
        open={showUpgradeGate}
        onClose={() => setShowUpgradeGate(false)}
      />
    </div>
  );
}
