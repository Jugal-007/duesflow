'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Loader2,
  Trash2,
} from 'lucide-react';
import { calculateCashFlowForecast, formatINR } from '@/lib/finance';
import { canAccess } from '@/lib/gates';
import { getSupabase } from '@/lib/supabase';
import type { Expense, InvoiceWithRelations } from '@/types/database';
import { useWorkspace } from '@/components/PlanSwitcher';
import { UpgradeGate } from '@/components/UpgradeGate';
import { CashFlowChart } from '@/components/CashFlowChart';

export interface CashFlowClientProps {
  initialInvoices: InvoiceWithRelations[];
  initialExpenses: Expense[];
}

export function CashFlowClient({
  initialInvoices,
  initialExpenses,
}: CashFlowClientProps) {
  const { workspace, setCashBalance } = useWorkspace();
  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [cashInput, setCashInput] = useState<string>(
    String(workspace.current_cash_balance)
  );

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Payroll');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 10);
    return d.toISOString().slice(0, 10);
  });
  const [isSaving, setIsSaving] = useState(false);

  const hasAccess = canAccess('cashflow_forecast', workspace);

  const forecast = useMemo(
    () =>
      calculateCashFlowForecast({
        currentCashBalance: workspace.current_cash_balance,
        invoices: initialInvoices,
        expenses,
      }),
    [expenses, initialInvoices, workspace.current_cash_balance]
  );

  const handleAddExpense = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return;
    }

    setIsSaving(true);
    try {
      const client = getSupabase();
      const newExpense: Expense = {
        id: crypto.randomUUID(),
        title: title.trim(),
        category,
        amount: numericAmount,
        due_date: dueDate,
      };

      if (client) {
        const { data } = await client
          .from('expenses')
          .insert({
            title: newExpense.title,
            category: newExpense.category,
            amount: newExpense.amount,
            due_date: newExpense.due_date,
          })
          .select('*')
          .single();

        if (data) {
          newExpense.id = data.id;
        }
      }

      setExpenses((prev) =>
        [...prev, newExpense].sort((a, b) => a.due_date.localeCompare(b.due_date))
      );
      setTitle('');
      setAmount('');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    setExpenses((prev) => prev.filter((exp) => exp.id !== id));
    const client = getSupabase();
    if (client) {
      await client.from('expenses').delete().eq('id', id);
    }
  };

  if (!hasAccess) {
    return (
      <div className="space-y-6 py-4">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/35 bg-indigo-500/10 px-3 py-1 text-[11px] font-semibold text-indigo-300">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Pro Cash-Flow Intelligence
          </span>
          <h1 className="mt-3 text-2xl font-semibold text-white">
            Delay-Adjusted 30-Day Cash-Flow Runway
          </h1>
        </div>
        <UpgradeGate feature="cashflow_forecast" />
      </div>
    );
  }

  const crunch = forecast.crunchAlert;

  return (
    <div className="animate-fade-up space-y-7 pb-12">
      {/* Header */}
      <section className="flex flex-col gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/35 bg-indigo-500/10 px-3 py-1 text-[11px] font-semibold text-indigo-300">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Delay-Adjusted 30-Day Liquidity Engine
          </span>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Delay-Adjusted Cash-Flow Forecast
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Shifts incoming receivables by each buyer’s actual historical delay days against fixed payroll, rent, and supplier outflows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = Number(cashInput);
              if (Number.isFinite(val) && val >= 0) {
                void setCashBalance(val);
              }
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5"
          >
            <label htmlFor="cash-balance-input" className="text-slate-400">
              Bank Cash (₹):
            </label>
            <input
              id="cash-balance-input"
              type="text"
              inputMode="numeric"
              value={cashInput}
              onChange={(e) => setCashInput(e.target.value.replace(/[^0-9]/g, ''))}
              className="w-24 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs font-semibold text-white"
            />
            <button
              type="submit"
              className="rounded bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500 cursor-pointer"
            >
              Update
            </button>
          </form>
          <div className="rounded-xl border border-slate-800 bg-slate-900/90 px-3.5 py-2">
            <span className="text-slate-400">Day 30 Projected:</span>{' '}
            <strong
              className={`font-mono ${
                forecast.endingBalance < 0 ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              {formatINR(forecast.endingBalance)}
            </strong>
          </div>
        </div>
      </section>

      {/* Cash-Crunch Warning Banner with 3-Step Causal Chain */}
      {crunch ? (
        <section
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-gradient-to-br from-rose-950/40 via-rose-950/20 to-slate-900/70 p-5 shadow-lg"
        >
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <h2 className="text-base font-semibold text-rose-100">
                  Red Cash-Crunch Warning: -{formatINR(crunch.shortfallAmount)} Shortfall on {crunch.label} (Day {crunch.day})
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-rose-200/90">
                  {crunch.culpritInvoice ? (
                    <>
                      <strong>{crunch.culpritInvoice.buyerName}</strong> owes{' '}
                      <strong className="font-mono">{formatINR(crunch.culpritInvoice.amount)}</strong> on{' '}
                      <span className="font-mono">{crunch.culpritInvoice.invoiceNo}</span> (due{' '}
                      <span className="font-mono">{crunch.culpritInvoice.dueDate}</span>), but averages{' '}
                      <strong className="font-mono">+{crunch.culpritInvoice.avgDelayDays} days late</strong> — pushing arrival to{' '}
                      <span className="font-mono">{crunch.culpritInvoice.expectedArrivalDate}</span>, leaving{' '}
                      <strong>{crunch.triggerExpense ?? 'scheduled outflows'}</strong> unfunded.
                    </>
                  ) : (
                    <>
                      Scheduled expense <strong>{crunch.triggerExpense ?? 'outflow'}</strong> pushes cash balance below ₹0.
                    </>
                  )}
                </p>
              </div>

              {crunch.culpritInvoice && (
                <div className="grid gap-2 text-[11px] sm:grid-cols-3">
                  <div className="rounded-lg border border-rose-500/25 bg-slate-950/60 px-3 py-2">
                    <span className="block text-slate-400">1. Contractual Due</span>
                    <span className="font-mono font-semibold text-slate-100">
                      {crunch.culpritInvoice.invoiceNo} • {crunch.culpritInvoice.dueDate}
                    </span>
                  </div>
                  <div className="rounded-lg border border-amber-500/25 bg-slate-950/60 px-3 py-2">
                    <span className="block text-slate-400">2. Historical Delay Shift</span>
                    <span className="font-mono font-semibold text-amber-300">
                      +{crunch.culpritInvoice.avgDelayDays}d → {crunch.culpritInvoice.expectedArrivalDate}
                    </span>
                  </div>
                  <div className="rounded-lg border border-rose-500/35 bg-rose-950/40 px-3 py-2">
                    <span className="block text-rose-200/80">3. Unfunded Outflow</span>
                    <span className="font-mono font-semibold text-rose-200">
                      {crunch.label}: -{formatINR(crunch.shortfallAmount)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="flex items-center gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-4 text-xs text-emerald-200">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>
            Healthy 30-day liquidity runway — no negative cash balance projected across scheduled expenses.
          </span>
        </section>
      )}

      {/* Recharts 30-Day Area Chart */}
      <section className="bezel-outer">
        <div className="bezel-inner p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                30-Day Running Cash Balance (Delay-Adjusted)
              </h2>
              <p className="text-xs text-slate-400">
                Dashed red line marks ₹0 liquidity floor; shaded red troughs indicate cash crunch dates.
              </p>
            </div>
          </div>
          <CashFlowChart series={forecast.series} />
        </div>
      </section>

      {/* Editable Upcoming Expenses Panel */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="bezel-outer lg:col-span-2">
          <div className="bezel-inner p-5">
            <h2 className="text-sm font-semibold text-white">
              Scheduled Outflows &amp; Expenses ({expenses.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Delete or add expenses to simulate live runway shifts on the chart above.
            </p>

            {expenses.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-800 p-4 text-xs text-slate-400">
                No upcoming expenses scheduled.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-800/80">
                {expenses.map((exp) => (
                  <li
                    key={exp.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-slate-100">{exp.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {exp.category} • Due{' '}
                        <span className="font-mono text-slate-300">{exp.due_date}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-rose-300 tabular-nums">
                        -{formatINR(exp.amount)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete ${exp.title}`}
                        onClick={() => void handleDeleteExpense(exp.id)}
                        className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-400 transition-colors hover:border-rose-500/40 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Add Expense Form */}
        <div className="bezel-outer">
          <div className="bezel-inner p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <CalendarPlus className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              Add Upcoming Expense
            </h2>

            <form onSubmit={handleAddExpense} className="mt-4 space-y-3.5">
              <div className="space-y-1">
                <label htmlFor="exp-title" className="block text-xs text-slate-300">
                  Expense Title *
                </label>
                <input
                  id="exp-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., GST Chalan / Plywood Lot"
                  className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="exp-category" className="block text-xs text-slate-300">
                    Category
                  </label>
                  <select
                    id="exp-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white"
                  >
                    <option value="Payroll">Payroll</option>
                    <option value="Facility">Facility</option>
                    <option value="Operations">Operations</option>
                    <option value="Tax">Tax / GST</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="exp-amount" className="block text-xs text-slate-300">
                    Amount (₹) *
                  </label>
                  <input
                    id="exp-amount"
                    type="text"
                    inputMode="numeric"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="20000"
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-xs text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="exp-due" className="block text-xs text-slate-300">
                  Due Date *
                </label>
                <input
                  id="exp-due"
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-xs text-white"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 cursor-pointer disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <span>Add Expense &amp; Recalculate</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
