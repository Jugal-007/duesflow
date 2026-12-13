'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Fingerprint,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  calculate37_2_gImpact,
  calculateDynamicPrice,
  formatINR,
} from '@/lib/finance';
import { canAccess } from '@/lib/gates';
import type { Buyer, DeliveryHandshake, Invoice } from '@/types/database';
import { useWorkspace } from '@/components/PlanSwitcher';
import { UpgradeGate } from '@/components/UpgradeGate';
import { DeliverySignaturePad } from '@/components/DeliverySignaturePad';

export interface SmartInvoiceClientProps {
  initialInvoice: Invoice;
  initialBuyer: Buyer | null;
  initialHandshake: DeliveryHandshake | null;
  initialDaysSinceIssue: number;
  isDemoFallback?: boolean;
}

const SIMULATOR_PRESETS = [
  { label: 'Day 5 (Early)', days: 5 },
  { label: 'Day 25 (Standard)', days: 25 },
  { label: 'Day 50 (Overdue)', days: 50 },
] as const;

function getStatusBadge(status: Invoice['status']) {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        classes: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
      };
    case 'overdue':
      return {
        label: 'Overdue',
        classes: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
      };
    case 'partially_paid':
      return {
        label: 'Partially Paid',
        classes: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
      };
    default:
      return {
        label: 'Pending',
        classes: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
      };
  }
}

export function SmartInvoiceClient({
  initialInvoice,
  initialBuyer,
  initialHandshake,
  initialDaysSinceIssue,
  isDemoFallback = false,
}: SmartInvoiceClientProps) {
  const { workspace } = useWorkspace();
  const upiDialogRef = useRef<HTMLDialogElement | null>(null);
  const upiHeadingId = useId();

  const [invoice, setInvoice] = useState<Invoice>(initialInvoice);
  const [handshake, setHandshake] = useState<DeliveryHandshake | null>(initialHandshake);
  const [simulatedDays, setSimulatedDays] = useState<number>(initialDaysSinceIssue);

  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [settlingAction, setSettlingAction] = useState<'pay_upi' | 'lock_mandate' | null>(null);
  const [settleMessage, setSettleMessage] = useState<string | null>(null);
  const [settleError, setSettleError] = useState<string | null>(null);

  const pricing = useMemo(
    () =>
      calculateDynamicPrice({
        amount: invoice.amount,
        paidAmount: invoice.paid_amount,
        daysSinceIssue: simulatedDays,
        creditDays: invoice.credit_days,
        earlyDiscountPct: invoice.early_discount_pct,
        earlyDiscountDays: invoice.early_discount_days,
        udyamRegistered: workspace.udyam_registered,
        rbiBankRate: workspace.rbi_bank_rate,
      }),
    [invoice, simulatedDays, workspace.rbi_bank_rate, workspace.udyam_registered]
  );

  const taxImpact = useMemo(
    () =>
      calculate37_2_gImpact({
        amount: invoice.amount,
        paidAmount: invoice.paid_amount,
        udyamRegistered: workspace.udyam_registered,
      }),
    [invoice.amount, invoice.paid_amount, workspace.udyam_registered]
  );

  const canSettle = canAccess('smart_invoice_settlement', workspace);
  const statusBadge = getStatusBadge(invoice.status);

  const upiUri = useMemo(() => {
    const sellerName = encodeURIComponent(workspace.business_name);
    const note = encodeURIComponent(`DuesFlow ${invoice.invoice_no}`);
    return `upi://pay?pa=barodafurniture@okaxis&pn=${sellerName}&am=${pricing.payable}&cu=INR&tn=${note}`;
  }, [invoice.invoice_no, pricing.payable, workspace.business_name]);

  useEffect(() => {
    const dialog = upiDialogRef.current;
    if (!dialog) return;

    if (upiModalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!upiModalOpen && dialog.open) {
      dialog.close();
    }
  }, [upiModalOpen]);

  useEffect(() => {
    const dialog = upiDialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      setUpiModalOpen(false);
    };
    dialog.addEventListener('close', handleClose);

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      return () => {
        dialog.removeEventListener('close', handleClose);
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, []);

  const handleSettle = async (action: 'pay_upi' | 'lock_mandate') => {
    setSettlingAction(action);
    setSettleError(null);
    setSettleMessage(null);

    try {
      const res = await fetch(`/api/invoices/${invoice.id}/settle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          daysSinceIssue: simulatedDays,
          plan: workspace.plan,
          udyamRegistered: workspace.udyam_registered,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        invoice?: Invoice;
        settledAmount?: number;
        scheduledDebitDate?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setSettleError(data.error ?? 'Could not complete settlement action.');
        return;
      }

      if (action === 'pay_upi') {
        setInvoice((prev) =>
          data.invoice ?? {
            ...prev,
            status: 'paid',
            paid_amount: prev.amount,
            mandate_status: prev.mandate_status === 'active' ? 'executed' : prev.mandate_status,
          }
        );
        setUpiModalOpen(false);
        setSettleMessage(
          `Payment of ${formatINR(data.settledAmount ?? pricing.payable)} confirmed via UPI. Invoice marked Paid.`
        );
      } else {
        setInvoice((prev) =>
          data.invoice ?? {
            ...prev,
            mandate_status: 'active',
          }
        );
        setSettleMessage(
          `eNACH / UPI AutoPay Mandate locked. Scheduled auto-debit on ${data.scheduledDebitDate ?? invoice.due_date}.`
        );
      }
    } catch {
      setSettleError('Network error during settlement. Please retry.');
    } finally {
      setSettlingAction(null);
    }
  };

  return (
    <div className="animate-fade-up mx-auto max-w-2xl space-y-6 pb-12">
      {/* 2-Step Checkout Stepper */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/[0.08] bg-slate-900/70 p-2 text-xs">
        <div
          className={`flex items-center gap-2 rounded-xl px-3 py-2 ${
            handshake
              ? 'bg-emerald-500/15 text-emerald-200'
              : 'bg-slate-800/80 text-white'
          }`}
        >
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
              handshake ? 'bg-emerald-500 text-slate-950' : 'bg-indigo-500 text-white'
            }`}
          >
            {handshake ? '✓' : '1'}
          </span>
          <span className="font-medium">Delivery Handshake</span>
        </div>
        <div
          className={`flex items-center gap-2 rounded-xl px-3 py-2 ${
            invoice.status === 'paid'
              ? 'bg-emerald-500/15 text-emerald-200'
              : 'bg-slate-950/60 text-slate-300'
          }`}
        >
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
              invoice.status === 'paid'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-700 text-slate-200'
            }`}
          >
            {invoice.status === 'paid' ? '✓' : '2'}
          </span>
          <span className="font-medium">Programmable Settlement</span>
        </div>
      </div>

      {/* Subtle Demo Day Simulator Bar */}
      <section
        aria-label="Hackathon Demo Day Simulator"
        className="rounded-2xl border border-indigo-500/35 bg-gradient-to-r from-indigo-950/50 via-indigo-950/30 to-slate-900/60 p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-200">
            <Sparkles className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            <span>Demo Day Simulator:</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Simulate days since invoice issue">
            {SIMULATOR_PRESETS.map((preset) => {
              const active = simulatedDays === preset.days;
              return (
                <button
                  key={preset.days}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSimulatedDays(preset.days)}
                  className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'border border-slate-700/80 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={simulatedDays === initialDaysSinceIssue && !SIMULATOR_PRESETS.some((p) => p.days === simulatedDays)}
              onClick={() => setSimulatedDays(initialDaysSinceIssue)}
              className="min-h-[34px] rounded-lg border border-slate-700/80 bg-slate-900/60 px-2.5 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
            >
              Actual (Day {initialDaysSinceIssue})
            </button>
          </div>
        </div>
        {isDemoFallback && (
          <p className="mt-2 text-[11px] text-slate-400">
            Running with pre-seeded demo data (run <code className="font-mono text-slate-300">supabase/schema.sql</code> &amp; <code className="font-mono text-slate-300">seed.sql</code> for live DB persistence).
          </p>
        )}
      </section>

      {/* Programmable Invoice Header & Dynamic Pricing Card */}
      <section className="bezel-outer">
        <div className="bezel-inner p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Smart Programmable Invoice
            </p>
            <h1 className="mt-1 font-mono text-xl font-bold tracking-tight text-slate-100">
              {invoice.invoice_no}
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Issued by <span className="font-medium text-white">{workspace.business_name}</span>
              {workspace.udyam_registered && workspace.udyam_number ? (
                <span className="ml-2 inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                  {workspace.udyam_number}
                </span>
              ) : null}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusBadge.classes}`}
          >
            {invoice.status === 'paid' ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : invoice.status === 'overdue' ? (
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{statusBadge.label}</span>
          </span>
        </div>

        {/* Buyer & Schedule Metadata */}
        <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
            <span className="block text-[11px] text-slate-400">Billed To</span>
            <span className="mt-0.5 block font-medium text-slate-100">
              {initialBuyer?.name ?? 'B2B Buyer'}
            </span>
            {initialBuyer?.gstin ? (
              <span className="mt-0.5 block font-mono text-[10px] text-slate-400">
                {initialBuyer.gstin}
              </span>
            ) : null}
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
            <span className="block text-[11px] text-slate-400">Issue Date</span>
            <span className="mt-0.5 block font-mono font-medium text-slate-100">
              {invoice.issue_date}
            </span>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
            <span className="block text-[11px] text-slate-400">Due Date</span>
            <span className="mt-0.5 block font-mono font-medium text-slate-100">
              {invoice.due_date}
            </span>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
            <span className="block text-[11px] text-slate-400">Simulated Day</span>
            <span className="mt-0.5 block font-mono font-medium text-indigo-300">
              Day {simulatedDays} / {invoice.credit_days}d
            </span>
          </div>
        </div>

        {/* Live Dynamic Price Breakdown */}
        <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Invoice Principal</span>
            <span className="font-mono font-medium text-slate-100">
              {formatINR(pricing.principal)}
            </span>
          </div>

          {pricing.mode === 'EARLY_DISCOUNT' && (
            <div className="mt-2 flex items-center justify-between text-xs text-emerald-300">
              <span>
                Early-Pay Discount ({invoice.early_discount_pct}% if paid by Day{' '}
                {invoice.early_discount_days})
              </span>
              <span className="font-mono font-semibold">
                - {formatINR(pricing.discount)}
              </span>
            </div>
          )}

          {pricing.mode === 'OVERDUE_STATUTORY' && (
            <div className="mt-2 flex items-center justify-between text-xs text-rose-300">
              <span>
                MSMED Sec 16 Statutory Interest ({pricing.overdueDays}d overdue @{' '}
                {pricing.annualStatutoryRatePct.toFixed(2)}% p.a. compounded)
              </span>
              <span className="font-mono font-semibold">
                + {formatINR(pricing.statutoryInterest)}
              </span>
            </div>
          )}

          {pricing.mode === 'OVERDUE_STANDARD' && (
            <div className="mt-2 flex items-center justify-between text-xs text-amber-300">
              <span>Overdue ({pricing.overdueDays}d past credit period — Unregistered)</span>
              <span className="font-mono">+ ₹0</span>
            </div>
          )}

          <div className="mt-3 flex items-baseline justify-between border-t border-slate-800 pt-3">
            <div>
              <span className="text-sm font-semibold text-slate-100">
                {invoice.status === 'paid' ? 'Settled Amount' : 'Payable Today'}
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-400">
                {pricing.mode === 'EARLY_DISCOUNT'
                  ? 'Early settlement incentive active'
                  : pricing.mode === 'OVERDUE_STATUTORY'
                  ? '3x RBI Bank Rate statutory compounding active'
                  : pricing.mode === 'OVERDUE_STANDARD'
                  ? 'Standard overdue terms'
                  : 'Standard net credit window'}
              </span>
            </div>
            <span className="font-mono text-2xl font-bold text-white">
              {invoice.status === 'paid'
                ? formatINR(invoice.paid_amount || invoice.amount)
                : formatINR(pricing.payable)}
            </span>
          </div>
        </div>

        {/* Section 37(2)(g) Statutory Warning when overdue & Udyam verified */}
        {invoice.status !== 'paid' &&
          pricing.mode === 'OVERDUE_STATUTORY' &&
          taxImpact.eligible && (
            <div className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-rose-100">
                    Section 37(2)(g) Tax-Disallowance Exposure: {formatINR(taxImpact.disallowedExpense)}
                  </p>
                  <p className="mt-1 leading-relaxed text-rose-200/90">
                    Estimated extra buyer tax hit (30% slab):{' '}
                    <span className="font-mono font-semibold text-white">
                      {formatINR(taxImpact.estimatedBuyerTaxHit)}
                    </span>
                    . Statutory MSMED interest ({formatINR(pricing.statutoryInterest)}) is strictly non-deductible.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Step 1: Zero-Dispute Delivery Handshake */}
      {handshake ? (
        <section
          aria-label="Verified Delivery Handshake"
          className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-5 shadow-lg"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/20 pb-3.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-emerald-100">
                  Cryptographic Delivery Handshake Verified
                </h2>
                <p className="text-[11px] text-emerald-300/80">
                  Confirmed by {handshake.verified_email} on{' '}
                  {new Date(handshake.verified_at).toLocaleString('en-IN')}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Dispute-Proof
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={handshake.photo_url}
                alt="Verified delivery photo proof"
                className="h-36 w-full object-cover"
              />
              <div className="px-3 py-1.5 text-[11px] text-slate-400">
                Delivery Photo / Challan
              </div>
            </div>

            <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={handshake.signature_data_url}
                alt="Buyer delivery signature"
                className="h-24 w-full object-contain"
              />
              <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-[11px] text-slate-400">
                <span>Receiver Signature</span>
                {handshake.gps_coords ? (
                  <span className="font-mono text-emerald-300">
                    GPS: {handshake.gps_coords}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/90 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <Fingerprint className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>SHA-256 Tamper-Proof Digest</span>
            </div>
            <p className="mt-1 break-all font-mono text-xs text-emerald-300">
              {handshake.sha256_hash}
            </p>
          </div>
        </section>
      ) : (
        <DeliverySignaturePad
          invoiceId={invoice.id}
          defaultEmail={initialBuyer?.email ?? ''}
          onVerified={(saved) => setHandshake(saved)}
        />
      )}

      {/* Step 2: Programmable Settlement (Pro) */}
      <section
        aria-label="Programmable Settlement"
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg"
      >
        <div className="mb-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            Step 2 • Programmable Settlement
          </span>
          <h2 className="mt-2 text-base font-semibold tracking-tight text-slate-100">
            Instant UPI Settlement or eNACH AutoPay Mandate
          </h2>
        </div>

        {!canSettle ? (
          <UpgradeGate feature="smart_invoice_settlement" />
        ) : invoice.status === 'paid' ? (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            <div className="flex items-center gap-2 font-semibold text-emerald-100">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              <span>Invoice Settled in Full</span>
            </div>
            <p className="mt-1 text-xs text-emerald-200/80">
              {settleMessage ??
                `Paid ${formatINR(invoice.paid_amount || invoice.amount)}. Buyer payment reliability stats updated.`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {settleMessage && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200"
              >
                {settleMessage}
              </div>
            )}

            {settleError && (
              <div
                role="alert"
                aria-live="polite"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
              >
                {settleError}
              </div>
            )}

            {invoice.mandate_status === 'active' && (
              <div className="rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-3.5 text-xs text-indigo-200">
                <div className="flex items-center gap-2 font-semibold text-indigo-100">
                  <Lock className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                  <span>eNACH / UPI AutoPay Mandate Active</span>
                </div>
                <p className="mt-1 text-indigo-200/85">
                  Auto-debit of {formatINR(pricing.principal)} is locked for{' '}
                  <span className="font-mono font-semibold">{invoice.due_date}</span>. You can still settle early via UPI below.
                </p>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setUpiModalOpen(true)}
                disabled={settlingAction !== null}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 cursor-pointer disabled:opacity-60"
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>Pay Now via UPI — {formatINR(pricing.payable)}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSettle('lock_mandate')}
                disabled={settlingAction !== null || invoice.mandate_status === 'active'}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 cursor-pointer disabled:opacity-60"
              >
                {settlingAction === 'lock_mandate' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Locking Mandate...</span>
                  </>
                ) : invoice.mandate_status === 'active' ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <span>AutoPay Mandate Locked</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                    <span>Lock {invoice.credit_days}-Day Credit via eNACH / AutoPay</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Native Modal Dialog for Simulated UPI QR Settlement */}
      <dialog
        ref={upiDialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby={upiHeadingId}
        className="m-auto w-full max-w-md rounded-2xl border border-slate-700/80 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300">
              Simulated UPI Checkout
            </span>
            <h1 id={upiHeadingId} className="mt-1.5 text-lg font-semibold text-white">
              Scan &amp; Pay {formatINR(pricing.payable)}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setUpiModalOpen(false)}
            aria-label="Close UPI payment dialog"
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center rounded-xl border border-slate-800 bg-white p-5">
          <QRCodeSVG value={upiUri} size={184} level="M" />
          <p className="mt-3 font-mono text-xs font-semibold text-slate-800">
            barodafurniture@okaxis
          </p>
          <p className="text-[11px] text-slate-500">
            Ref: {invoice.invoice_no} • {formatINR(pricing.payable)}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setUpiModalOpen(false)}
            className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={settlingAction === 'pay_upi'}
            onClick={() => void handleSettle('pay_upi')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer disabled:opacity-60"
          >
            {settlingAction === 'pay_upi' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Confirming...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Confirm Payment</span>
              </>
            )}
          </button>
        </div>
      </dialog>
    </div>
  );
}
