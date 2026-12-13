'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BadgeCheck,
  Fingerprint,
  Printer,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import {
  calculate37_2_gImpact,
  calculateDynamicPrice,
  formatINR,
} from '@/lib/finance';
import { canAccess } from '@/lib/gates';
import type { InvoiceWithRelations } from '@/types/database';
import { useWorkspace } from '@/components/PlanSwitcher';
import { UpgradeGate } from '@/components/UpgradeGate';

export interface SamadhaanClientProps {
  invoice: InvoiceWithRelations;
  daysSinceIssue: number;
}

export function SamadhaanClient({
  invoice,
  daysSinceIssue,
}: SamadhaanClientProps) {
  const { workspace } = useWorkspace();
  const hasAccess = canAccess('samadhaan_packet', workspace);

  const pricing = useMemo(
    () =>
      calculateDynamicPrice({
        amount: invoice.amount,
        paidAmount: invoice.paid_amount,
        daysSinceIssue,
        creditDays: invoice.credit_days,
        earlyDiscountPct: invoice.early_discount_pct,
        earlyDiscountDays: invoice.early_discount_days,
        udyamRegistered: workspace.udyam_registered,
        rbiBankRate: workspace.rbi_bank_rate,
      }),
    [daysSinceIssue, invoice, workspace.rbi_bank_rate, workspace.udyam_registered]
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

  if (!hasAccess) {
    return (
      <div className="space-y-6 py-4">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <Scale className="h-3.5 w-3.5" aria-hidden="true" />
            Pro + Udyam Legal Export
          </span>
          <h1 className="mt-3 text-2xl font-semibold text-white">
            MSME Samadhaan Evidence Packet
          </h1>
        </div>
        <UpgradeGate feature="samadhaan_packet" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      {/* Non-Printable Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 print:hidden">
        <Link
          href={`/invoices/${invoice.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to {invoice.invoice_no}
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500 cursor-pointer"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>Print / Save as PDF</span>
        </button>
      </div>

      {/* Formal Print-Ready Legal Evidence Bundle */}
      <article className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl sm:p-10 print:border-0 print:p-0 print:shadow-none">
        {/* Document Masthead */}
        <header className="border-b-2 border-slate-900 pb-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                MSEFC / MSME Samadhaan Statutory Claim Dossier
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
                Delayed Payment Legal Evidence Packet
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Filed under MSMED Act, 2006 (Sections 15, 16 &amp; 18) &amp; Income Tax Act Section 37(2)(g)
              </p>
            </div>
            <div className="text-right font-mono text-xs text-slate-700">
              <p className="font-bold text-slate-950">REF: {invoice.invoice_no}</p>
              <p>Generated: {new Date().toLocaleDateString('en-IN')}</p>
            </div>
          </div>
        </header>

        {/* Parties Grid */}
        <section className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-300 bg-slate-50 p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Claimant (Udyam MSME Supplier)
            </p>
            <h2 className="mt-1 text-base font-bold text-slate-950">
              {workspace.business_name}
            </h2>
            <p className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {workspace.udyam_number ?? 'UDYAM-GJ-24-0018492'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Location: Makarpura GIDC, Vadodara, Gujarat
            </p>
          </div>

          <div className="rounded-xl border border-slate-300 bg-slate-50 p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Respondent (Defaulting Buyer)
            </p>
            <h2 className="mt-1 text-base font-bold text-slate-950">
              {invoice.buyer?.name ?? 'Buyer Entity'}
            </h2>
            <p className="mt-1 font-mono text-xs font-semibold text-slate-800">
              GSTIN: {invoice.buyer?.gstin ?? 'Not Provided'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Email: {invoice.buyer?.email ?? '—'} • Phone: {invoice.buyer?.phone ?? '—'}
            </p>
          </div>
        </section>

        {/* Statutory Interest & Section 37(2)(g) Table */}
        <section className="mt-7">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
            1. Section 37(2)(g) &amp; MSMED Section 16 Interest Calculation
          </h2>
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-300">
            <table className="w-full border-collapse text-left text-xs">
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <th scope="row" className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                    Invoice Number &amp; Issue Date
                  </th>
                  <td className="px-4 py-2.5 font-mono text-slate-950">
                    {invoice.invoice_no} • Issued {invoice.issue_date} (Due {invoice.due_date})
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                    Unpaid Principal Amount
                  </th>
                  <td className="px-4 py-2.5 font-mono font-bold text-slate-950">
                    {formatINR(pricing.principal)}
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                    Overdue Duration &amp; Statutory Interest Rate
                  </th>
                  <td className="px-4 py-2.5 font-mono text-slate-950">
                    {pricing.overdueDays} days past {invoice.credit_days}d credit • 3x RBI Bank Rate ({workspace.rbi_bank_rate}% × 3 = {(workspace.rbi_bank_rate * 3).toFixed(2)}% p.a. compounded monthly)
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                    Accrued MSMED Section 16 Compound Interest
                  </th>
                  <td className="px-4 py-2.5 font-mono font-bold text-rose-700">
                    + {formatINR(pricing.statutoryInterest)} (Non-deductible under Sec 23 MSMED Act)
                  </td>
                </tr>
                <tr className="bg-slate-100">
                  <th scope="row" className="px-4 py-3 font-bold text-slate-950">
                    Total Statutory Claim Amount
                  </th>
                  <td className="px-4 py-3 font-mono text-base font-bold text-slate-950">
                    {formatINR(pricing.payable)}
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                    Buyer Income Tax Sec 37(2)(g) Disallowance
                  </th>
                  <td className="px-4 py-2.5 font-mono text-slate-900">
                    {formatINR(taxImpact.disallowedExpense)} disallowed deduction • Est. 30% extra tax hit:{' '}
                    <strong className="text-rose-700">{formatINR(taxImpact.estimatedBuyerTaxHit)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* SHA-256 Delivery Proof */}
        <section className="mt-7">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
            2. Cryptographic Proof of Delivery (Zero-Dispute Handshake)
          </h2>
          {invoice.delivery_handshake ? (
            <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Verified by {invoice.delivery_handshake.verified_email}
                </span>
                <span className="font-mono text-slate-700">
                  {new Date(invoice.delivery_handshake.verified_at).toLocaleString('en-IN')} • GPS:{' '}
                  {invoice.delivery_handshake.gps_coords ?? 'Not captured'}
                </span>
              </div>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={invoice.delivery_handshake.photo_url}
                  alt="Delivery proof photograph"
                  className="h-32 w-full rounded-lg border border-slate-300 object-cover"
                />
                <div className="flex flex-col justify-between rounded-lg border border-slate-300 bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={invoice.delivery_handshake.signature_data_url}
                    alt="Receiver signature"
                    className="h-20 w-full object-contain"
                  />
                  <span className="text-center text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Authorized Receiver Signature
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-800">
                <Fingerprint className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span className="break-all">SHA-256: {invoice.delivery_handshake.sha256_hash}</span>
              </div>
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              Delivery Handshake pending buyer sign-off on Smart Invoice Portal.
            </p>
          )}
        </section>

        {/* Reminder Audit Trail */}
        <section className="mt-7">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
            3. Demand &amp; Compliance Notice Audit Trail
          </h2>
          {invoice.reminder_logs.length > 0 ? (
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-300">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                    <th scope="col" className="px-4 py-2">Stage</th>
                    <th scope="col" className="px-4 py-2">Recipient</th>
                    <th scope="col" className="px-4 py-2">Notes</th>
                    <th scope="col" className="px-4 py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {invoice.reminder_logs.map((log, idx) => (
                    <tr key={`${log.sent_at}-${idx}`}>
                      <td className="px-4 py-2 font-mono font-semibold text-slate-900">
                        {log.stage}
                      </td>
                      <td className="px-4 py-2 text-slate-700">{log.recipient}</td>
                      <td className="px-4 py-2 text-slate-700">{log.note ?? 'Sent'}</td>
                      <td className="px-4 py-2 font-mono text-slate-600">
                        {new Date(log.sent_at).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-600">No notice logs recorded yet.</p>
          )}
        </section>

        <footer className="mt-8 border-t border-slate-300 pt-4 text-[11px] text-slate-500">
          Generated electronically by DuesFlow Programmable MSME Receivables Engine for MSEFC / MSME Samadhaan submission.
        </footer>
      </article>
    </div>
  );
}
