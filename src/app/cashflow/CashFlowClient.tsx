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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Pro Cash-Flow Intelligence
          </span>
          <h1 className="mt-3 text-2xl font-semibold text-slate-900">
            Delay-Adjusted 30-Day Cash-Flow Runway
          </h1>
        </div>
        <UpgradeGate feature="cashflow_forecast" />
      </div>
    );
  }

  const crunch = forecast.crunchAlert;

  return (
    <div className="animate-fade-up space-y-6 pb-10">
      {/* Compact Header + Live Bank Balance Bar */}
      <section className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Delay-Adjusted 30-Day Liquidity Engine
          </span>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Delay-Adjusted Cash-Flow Forecast
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Shifts receivables by each buyer’s actual average delay days against scheduled payroll, rent, and supplier outflows.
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
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-xs"
          >
            <label htmlFor="cash-balance-input" className="font-medium text-slate-600">
              Bank Cash (₹):
            </label>
            <input
              id="cash-balance-input"
              type="text"
              inputMode="numeric"
              value={cashInput}
              onChange={(e) => setCashInput(e.target.value.replace(/[^0-9]/g, ''))}
              className="w-24 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              className="btn-tactile rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Update
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-xs">
            <span className="text-slate-500">Day 30 Projected:</span>{' '}
            <strong
              className={`font-mono ${
                forecast.endingBalance < 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {formatINR(forecast.endingBalance)}
            </strong>
          </div>
        </div>
      </section>

      {/* Above-the-Fold 12-Col Cockpit: Chart + Crunch Left (8 cols) | Expenses Right (4 cols) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          {/* Crunch Warning or Healthy Banner */}
          {crunch ? (
            <section
              role="alert"
              className="toast-enter card-surface border-l-4 border-l-rose-600 p-5"
            >
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex-1 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
                      Cash-Crunch Warning: -{formatINR(crunch.shortfallAmount)} Shortfall on {crunch.label} (Day {crunch.day})
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {crunch.culpritInvoice ? (
                        <>
                          <strong className="text-slate-900">{crunch.culpritInvoice.buyerName}</strong> owes{' '}
                          <strong className="font-mono text-slate-900">{formatINR(crunch.culpritInvoice.amount)}</strong> on{' '}
                          <span className="font-mono text-slate-800">{crunch.culpritInvoice.invoiceNo}</span>, but averages{' '}
                          <strong className="font-mono text-rose-600">+{crunch.culpritInvoice.avgDelayDays}d late</strong> — leaving{' '}
                          <strong className="text-slate-900">{crunch.triggerExpense ?? 'scheduled outflows'}</strong> unfunded.
                        </>
                      ) : (
                        <>
                          Scheduled expense <strong className="text-slate-900">{crunch.triggerExpense ?? 'outflow'}</strong> pushes cash balance below ₹0.
                        </>
                      )}
                    </p>
                  </div>

                  {crunch.culpritInvoice && (
                    <div className="grid gap-2 text-xs sm:grid-cols-3">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                        <span className="block text-[11px] text-slate-500">1. Contractual Due</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {crunch.culpritInvoice.invoiceNo} · {crunch.culpritInvoice.dueDate}
                        </span>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
                        <span className="block text-[11px] text-amber-800">2. Delay Shift</span>
                        <span className="font-mono font-semibold text-amber-900">
                          +{crunch.culpritInvoice.avgDelayDays}d → {crunch.culpritInvoice.expectedArrivalDate}
                        </span>
                      </div>
                      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
                        <span className="block text-[11px] text-rose-700">3. Unfunded Deficit</span>
                        <span className="font-mono font-semibold text-rose-700">
                          {crunch.label}: -{formatINR(crunch.shortfallAmount)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <section className="toast-enter card-surface flex items-center gap-3 border-l-4 border-l-emerald-600 p-4 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                Healthy 30-day liquidity runway — no negative cash balance projected across scheduled expenses.
              </span>
            </section>
          )}

          {/* Recharts 30-Day Area Chart */}
          <section className="card-surface p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  30-Day Running Cash Balance (Delay-Adjusted)
                </h2>
                <p className="text-xs text-slate-500">
                  Dashed line marks ₹0 liquidity floor; crimson troughs highlight cash-crunch windows.
                </p>
              </div>
            </div>
            <CashFlowChart series={forecast.series} />
          </section>
        </div>

        {/* Right 4 Columns: Expenses List + Quick Add Form (Above the Fold!) */}
        <aside className="space-y-5 xl:col-span-4">
          <div className="card-surface p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Scheduled Outflows ({expenses.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Edit outflows to test live runway impact.
            </p>

            {expenses.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                No upcoming expenses scheduled.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {expenses.map((exp) => (
                  <li
                    key={exp.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{exp.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {exp.category} · <span className="font-mono">{exp.due_date}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono font-semibold text-rose-600 tabular-nums">
                        -{formatINR(exp.amount)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete ${exp.title}`}
                        onClick={() => void handleDeleteExpense(exp.id)}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card-surface p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CalendarPlus className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Add Upcoming Expense
            </h2>

            <form onSubmit={handleAddExpense} className="mt-3.5 space-y-3">
              <div className="space-y-1">
                <label htmlFor="exp-title" className="block text-xs font-medium text-slate-700">
                  Expense Title *
                </label>
                <input
                  id="exp-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., GST Challan / Plywood Lot"
                  className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="exp-category" className="block text-xs font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    id="exp-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                  >
                    <option value="Payroll">Payroll</option>
                    <option value="Facility">Facility</option>
                    <option value="Operations">Operations</option>
                    <option value="Tax">Tax / GST</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="exp-amount" className="block text-xs font-medium text-slate-700">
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
                    className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="exp-due" className="block text-xs font-medium text-slate-700">
                  Due Date *
                </label>
                <input
                  id="exp-due"
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className={`btn-lift flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-60 ${
                  isSaving ? 'btn-loading' : ''
                }`}
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 spin-fast" aria-hidden="true" />
                ) : (
                  <span>Add Expense &amp; Recalculate</span>
                )}
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
