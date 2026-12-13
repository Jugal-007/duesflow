'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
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
        classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
      };
    case 'overdue':
      return {
        label: 'Overdue',
        classes: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
      };
    case 'partially_paid':
      return {
        label: 'Partial',
        classes: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
      };
    default:
      return {
        label: 'Pending',
        classes: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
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

    for (const inv of invoices) {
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
      overdueAmount,
      paidThisMonth,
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
        providerWarning?: string | null;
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
          ? `Dispatched ${stage.replaceAll('_', ' ')} email to ${recipientEmail} for ${candidate.invoice_no}.`
          : `Evaluated ${candidate.invoice_no} (${stage.replaceAll('_', ' ')}) and appended audit log for ${recipientEmail}.`
      );
    } catch {
      setCycleError('Network error while triggering scheduled email cycle.');
    } finally {
      setIsTriggeringCycle(false);
    }
  };

  const crunch = metrics.forecast.crunchAlert;

  return (
    <div className="space-y-8 pb-12">
      {/* Executive Header */}
      <section className="flex flex-col gap-5 border-b border-slate-800/80 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/90 px-3 py-1 text-[11px] font-medium text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              {workspace.business_name}
            </span>
            {workspace.udyam_registered ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {workspace.udyam_number ?? 'UDYAM VERIFIED'}
              </span>
            ) : (
              <Link
                href="/udyam"
                className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Unregistered — Unlock Sec 37(2)(g) Protection
              </Link>
            )}
            {isFallback && (
              <span className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-400">
                Seeded Preview
              </span>
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Receivables &amp; Cash-Flow Command
          </h1>
          <p className="max-w-2xl text-sm text-slate-400">
            Track dispute-proof deliveries, delay-adjusted liquidity risk, and statutory MSME enforcement across active B2B invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isTriggeringCycle}
            onClick={() => void handleRunReminderCycle()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 cursor-pointer disabled:opacity-60"
          >
            {isTriggeringCycle ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Evaluating Dues...</span>
              </>
            ) : (
              <>
                <MailCheck className="h-4 w-4" aria-hidden="true" />
                <span>Trigger Scheduled Email Cycle</span>
              </>
            )}
          </button>

          <Link
            href="/invoices"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <FileText className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>Manage Invoices</span>
          </Link>
        </div>
      </section>

      {cycleStatus && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{cycleStatus}</span>
        </div>
      )}

      {cycleError && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{cycleError}</span>
        </div>
      )}

      {/* 4 Double-Bezel KPI Cards */}
      <section aria-label="Key financial metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Total Pending */}
        <div className="bezel-outer">
          <div className="bezel-inner flex h-full flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Total Pending</span>
              <Clock className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            </div>
            <div className="mt-4">
              <p className="font-mono text-2xl font-bold tracking-tight text-white tabular-nums">
                {formatINR(metrics.totalPending)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Across {invoices.filter((i) => i.status !== 'paid').length} open invoices
              </p>
            </div>
          </div>
        </div>

        {/* KPI 2: Overdue Amount */}
        <div className="bezel-outer">
          <div className="bezel-inner flex h-full flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Overdue Amount</span>
              <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden="true" />
            </div>
            <div className="mt-4">
              <p className="font-mono text-2xl font-bold tracking-tight text-rose-300 tabular-nums">
                {formatINR(metrics.overdueAmount)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {workspace.udyam_registered
                  ? `Buyer tax hit: ${formatINR(metrics.overdueTaxImpact.estimatedBuyerTaxHit)}`
                  : 'Verify Udyam for Sec 37(2)(g)'}
              </p>
            </div>
          </div>
        </div>

        {/* KPI 3: Paid This Month */}
        <div className="bezel-outer">
          <div className="bezel-inner flex h-full flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Paid This Month</span>
              <TrendingUp className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            </div>
            <div className="mt-4">
              <p className="font-mono text-2xl font-bold tracking-tight text-emerald-300 tabular-nums">
                {formatINR(metrics.paidThisMonth)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Bank balance: {formatINR(workspace.current_cash_balance)}
              </p>
            </div>
          </div>
        </div>

        {/* KPI 4: Projected 30-Day Cash Status */}
        <div className="bezel-outer">
          <div className="bezel-inner flex h-full flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                30-Day Cash Status
              </span>
              {crunch ? (
                <TrendingDown className="h-4 w-4 text-rose-400" aria-hidden="true" />
              ) : (
                <Activity className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              )}
            </div>
            <div className="mt-4">
              <p
                className={`font-mono text-2xl font-bold tracking-tight tabular-nums ${
                  crunch ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {crunch ? `-${formatINR(crunch.shortfallAmount)}` : formatINR(metrics.forecast.endingBalance)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {crunch
                  ? `Crunch on ${crunch.label} (${crunch.triggerExpense ?? 'Expenses'})`
                  : 'No projected deficit in 30d'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Delay-Adjusted Cash-Crunch Early Warning Strip */}
      {crunch && (
        <section
          aria-label="Delay-adjusted liquidity warning"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-500/35 bg-rose-950/25 p-5 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-300">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-rose-100">
                Projected Cash Crunch of {formatINR(crunch.shortfallAmount)} on {crunch.label} (Day {crunch.day})
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-rose-200/85">
                {crunch.culpritInvoice
                  ? `${crunch.culpritInvoice.buyerName}'s ${crunch.culpritInvoice.invoiceNo} (${formatINR(crunch.culpritInvoice.amount)}) averages +${crunch.culpritInvoice.avgDelayDays}d late, shifting arrival past ${crunch.triggerExpense ?? 'scheduled outflows'}.`
                  : `Scheduled outflows exceed current cash balance of ${formatINR(workspace.current_cash_balance)}.`}
              </p>
            </div>
          </div>

          <Link
            href="/cashflow"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-100 transition-colors hover:bg-rose-500/25"
          >
            <span>Inspect 30-Day Runway</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* Recent Invoices Quick Action Table */}
      <section className="bezel-outer">
        <div className="bezel-inner overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4">
            <div>
              <h2 id="recent-invoices-heading" className="text-base font-semibold text-white">
                Active MSME Receivables
              </h2>
              <p className="text-xs text-slate-400">
                Jump directly to Buyer Smart Links, SHA-256 Delivery Handshakes, or MSME Samadhaan Legal Packets.
              </p>
            </div>
            <Link
              href="/invoices"
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              View all invoices →
            </Link>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="recent-invoices-heading"
            className="overflow-x-auto"
          >
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th scope="col" className="px-5 py-3">Invoice</th>
                  <th scope="col" className="px-4 py-3">Buyer</th>
                  <th scope="col" className="px-4 py-3 text-right">Amount</th>
                  <th scope="col" className="px-4 py-3">Due Date</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Handshake</th>
                  <th scope="col" className="px-5 py-3 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {invoices.map((inv) => {
                  const pill = getStatusPill(inv.status);
                  return (
                    <tr
                      key={inv.id}
                      className="transition-colors hover:bg-slate-800/35"
                    >
                      <th scope="row" className="px-5 py-3.5 font-mono font-semibold text-slate-100">
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="hover:text-indigo-300 hover:underline"
                        >
                          {inv.invoice_no}
                        </Link>
                      </th>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-200">
                          {inv.buyer?.name ?? 'Buyer'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Avg delay: {inv.buyer ? `${inv.buyer.avg_delay_days > 0 ? `+${inv.buyer.avg_delay_days}` : inv.buyer.avg_delay_days}d` : '0d'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-white tabular-nums">
                        {formatINR(inv.amount)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-300">
                        {inv.due_date}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pill.classes}`}
                        >
                          {pill.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {inv.delivery_handshake ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            SHA-256
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[11px] text-slate-400">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            href={`/i/${inv.public_token}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1.5 text-[11px] font-medium text-indigo-300 transition-colors hover:bg-indigo-500/20"
                          >
                            <span>Smart Link</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                          <Link
                            href={`/invoices/${inv.id}/samadhaan`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-700"
                          >
                            <Scale className="h-3 w-3 text-slate-400" aria-hidden="true" />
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
