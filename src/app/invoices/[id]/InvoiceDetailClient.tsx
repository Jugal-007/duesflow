'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Fingerprint,
  IndianRupee,
  Loader2,
  Mail,
  MessageCircle,
  Scale,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  calculate37_2_gImpact,
  calculateDynamicPrice,
  formatINR,
} from '@/lib/finance';
import { canAccess } from '@/lib/gates';
import { getSupabase } from '@/lib/supabase';
import type {
  InvoiceDocument,
  InvoiceWithRelations,
  ReminderLog,
  ReminderStage,
} from '@/types/database';
import { useWorkspace } from '@/components/PlanSwitcher';
import { UpgradeGate } from '@/components/UpgradeGate';

export interface InvoiceDetailClientProps {
  initialInvoice: InvoiceWithRelations;
  appUrl: string;
  daysSinceIssue: number;
}

export function InvoiceDetailClient({
  initialInvoice,
  appUrl,
  daysSinceIssue,
}: InvoiceDetailClientProps) {
  const { workspace } = useWorkspace();
  const [invoice, setInvoice] = useState<InvoiceWithRelations>(initialInvoice);
  const [copied, setCopied] = useState(false);

  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [docType, setDocType] = useState('purchase_order');
  const [docStatus, setDocStatus] = useState<string | null>(null);

  const [partialAmountInput, setPartialAmountInput] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const [recipientEmailInput, setRecipientEmailInput] = useState(
    initialInvoice.buyer?.email ?? 'accounts@buyer.in'
  );
  const [sendingStage, setSendingStage] = useState<ReminderStage | null>(null);
  const [reminderStatus, setReminderStatus] = useState<string | null>(null);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [gateFeature, setGateFeature] = useState<'automated_reminders' | 'section_37_2_g' | null>(null);

  const smartLink = `${appUrl.replace(/\/$/, '')}/i/${invoice.public_token}`;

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

  const canSendProReminders = canAccess('automated_reminders', workspace);
  const canSend37_2_g = canAccess('section_37_2_g', workspace);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(smartLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = smartLink;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      } catch {
        setCopied(false);
      }
    }
  };

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingDoc(true);
    setDocStatus(null);

    try {
      const client = getSupabase();
      let docUrl = '';

      if (client) {
        const path = `docs/${invoice.id}-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const { error: uploadErr } = await client.storage
          .from('vault')
          .upload(path, file, { upsert: true });

        if (!uploadErr) {
          docUrl = client.storage.from('vault').getPublicUrl(path).data.publicUrl;
        }
      }

      if (!docUrl) {
        docUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.readAsDataURL(file);
        });
      }

      const newDoc: InvoiceDocument = {
        name: file.name,
        type: docType,
        url: docUrl,
        uploaded_at: new Date().toISOString(),
      };

      const nextDocs = [...invoice.documents, newDoc];
      if (client) {
        await client
          .from('invoices')
          .update({ documents: nextDocs })
          .eq('id', invoice.id);
      }

      setInvoice((prev) => ({ ...prev, documents: nextDocs }));
      setDocStatus(`Attached ${file.name} (${docType.replace('_', ' ')}) to Document Vault.`);
    } finally {
      setIsUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleDeleteDocument = async (index: number) => {
    const nextDocs = invoice.documents.filter((_, i) => i !== index);
    setInvoice((prev) => ({ ...prev, documents: nextDocs }));
    const client = getSupabase();
    if (client) {
      await client
        .from('invoices')
        .update({ documents: nextDocs })
        .eq('id', invoice.id);
    }
  };

  const handleUpdateInvoiceStatus = async (
    nextStatus: InvoiceWithRelations['status'],
    nextPaidAmount?: number
  ) => {
    setIsUpdatingStatus(true);
    setStatusFeedback(null);
    const resolvedPaid =
      nextPaidAmount !== undefined
        ? Math.min(invoice.amount, Math.max(0, nextPaidAmount))
        : nextStatus === 'paid'
        ? invoice.amount
        : nextStatus === 'pending' || nextStatus === 'overdue'
        ? 0
        : invoice.paid_amount;

    try {
      const client = getSupabase();
      if (client) {
        await client
          .from('invoices')
          .update({ status: nextStatus, paid_amount: resolvedPaid })
          .eq('id', invoice.id);
      }
      setInvoice((prev) => ({
        ...prev,
        status: nextStatus,
        paid_amount: resolvedPaid,
      }));
      setStatusFeedback(
        `Updated status to ${nextStatus.replace('_', ' ')} (Paid: ${formatINR(resolvedPaid)}).`
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleRecordPartialPayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const added = Number(partialAmountInput);
    if (!Number.isFinite(added) || added <= 0) return;
    const totalPaid = Math.min(invoice.amount, invoice.paid_amount + added);
    const nextStatus: InvoiceWithRelations['status'] =
      totalPaid >= invoice.amount ? 'paid' : 'partially_paid';
    await handleUpdateInvoiceStatus(nextStatus, totalPaid);
    setPartialAmountInput('');
  };

  const handleSendReminder = async (stage: ReminderStage) => {
    if (!canSendProReminders) {
      setGateFeature('automated_reminders');
      return;
    }
    if (stage === 'overdue_37_2_g' && !canSend37_2_g) {
      setGateFeature('section_37_2_g');
      return;
    }

    const recipientEmail =
      recipientEmailInput.trim() || invoice.buyer?.email || 'accounts@buyer.in';
    setSendingStage(stage);
    setReminderStatus(null);
    setReminderError(null);

    try {
      const res = await fetch('/api/reminders/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: invoice.id,
          stage,
          recipientEmail,
          plan: workspace.plan,
          udyamRegistered: workspace.udyam_registered,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        emailSent?: boolean;
        log?: ReminderLog;
        reminder_logs?: ReminderLog[];
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setReminderError(data.error ?? 'Failed to dispatch reminder.');
        return;
      }

      setInvoice((prev) => ({
        ...prev,
        reminder_logs:
          data.reminder_logs ??
          (data.log ? [...prev.reminder_logs, data.log] : prev.reminder_logs),
      }));

      setReminderStatus(
        data.emailSent
          ? `Real email dispatched (${stage.replaceAll('_', ' ')}) — logged in audit trail.`
          : `Audit reminder recorded for ${recipientEmail} (${stage.replaceAll('_', ' ')}).`
      );
    } catch {
      setReminderError('Network error while sending reminder.');
    } finally {
      setSendingStage(null);
    }
  };

  const mailtoHref = useMemo(() => {
    const recipient = invoice.buyer?.email ?? '';
    const subject = encodeURIComponent(
      `Payment Reminder: ${invoice.invoice_no} (${formatINR(pricing.payable)})`
    );
    const body = encodeURIComponent(
      `Hello ${invoice.buyer?.name ?? ''},\n\nPlease find your Smart Invoice link for ${invoice.invoice_no} (${formatINR(pricing.payable)} payable, due ${invoice.due_date}):\n${smartLink}\n\nThank you,\n${workspace.business_name}`
    );
    return `mailto:${recipient}?subject=${subject}&body=${body}`;
  }, [invoice, pricing.payable, smartLink, workspace.business_name]);

  const whatsappHref = useMemo(() => {
    const rawPhone = (invoice.buyer?.phone ?? '').replace(/[^0-9]/g, '');
    const msg = encodeURIComponent(
      `Namaste ${invoice.buyer?.name ?? ''}, here is the Smart Invoice Link for ${invoice.invoice_no} (${formatINR(pricing.payable)} payable, due ${invoice.due_date}) from ${workspace.business_name}: ${smartLink}`
    );
    return rawPhone ? `https://wa.me/${rawPhone}?text=${msg}` : `https://wa.me/?text=${msg}`;
  }, [invoice, pricing.payable, smartLink, workspace.business_name]);

  const statutoryProgressPct = Math.min(100, Math.round((daysSinceIssue / 45) * 100));

  return (
    <div className="animate-fade-up space-y-6 pb-10">
      {/* Top Breadcrumb + Samadhaan Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Invoices
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold text-slate-900">
              {invoice.invoice_no}
            </h1>
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                invoice.status === 'paid'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : invoice.status === 'overdue'
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : invoice.status === 'partially_paid'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-indigo-200 bg-indigo-50 text-indigo-700'
              }`}
            >
              {invoice.status.replace('_', ' ')}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Buyer: <strong className="text-slate-900">{invoice.buyer?.name ?? 'Buyer'}</strong> ·{' '}
            <span className="font-mono">{invoice.buyer?.gstin ?? 'No GSTIN'}</span> · Due{' '}
            <span className="font-mono">{invoice.due_date}</span>
          </p>
        </div>

        <Link
          href={`/invoices/${invoice.id}/samadhaan`}
          className="btn-lift inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
        >
          <Scale className="h-4 w-4" aria-hidden="true" />
          <span>Export MSME Samadhaan Legal Packet</span>
        </Link>
      </div>

      {/* Above-the-Fold 12-Col Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 Columns: Statutory Countdown + Reminders + Document Vault */}
        <div className="space-y-6 lg:col-span-8">
          {/* 15/45-Day Statutory Countdown + Status Tracker */}
          <section className="card-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                MSMED Act 15 / 45-Day Statutory Countdown
              </h2>
              <span className="text-xs font-medium text-slate-600">
                Day <strong className="font-mono text-slate-900">{daysSinceIssue}</strong> of 45 max ceiling
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`progress-fill h-full rounded-full ${
                  daysSinceIssue > 45
                    ? 'bg-rose-600'
                    : daysSinceIssue > invoice.credit_days
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
                }`}
                style={{ width: `${statutoryProgressPct}%` }}
              />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <span className="block text-[11px] text-slate-500">Principal / Paid</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatINR(invoice.amount)}
                </span>
                <span className="block font-mono text-[10px] text-emerald-700">
                  Paid: {formatINR(invoice.paid_amount)}
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <span className="block text-[11px] text-slate-500">Live Payable Today</span>
                <span className="font-mono font-semibold text-indigo-700">
                  {formatINR(pricing.payable)}
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <span className="block text-[11px] text-slate-500">Buyer Sec 37(2)(g) Hit</span>
                <span className="font-mono font-semibold text-rose-600">
                  {taxImpact.eligible ? formatINR(taxImpact.estimatedBuyerTaxHit) : 'N/A'}
                </span>
              </div>
            </div>

            {/* Manual Status & Partial Payment Tracker */}
            <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700">
                  Manual Status Tracking:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['pending', 'partially_paid', 'overdue', 'paid'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => void handleUpdateInvoiceStatus(st)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize cursor-pointer ${
                        invoice.status === st
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {invoice.status !== 'paid' && (
                <form onSubmit={handleRecordPartialPayment} className="flex flex-wrap items-center gap-2">
                  <label htmlFor="partial-pay-input" className="text-xs text-slate-600">
                    Record Payment (₹):
                  </label>
                  <input
                    id="partial-pay-input"
                    type="text"
                    inputMode="numeric"
                    value={partialAmountInput}
                    onChange={(e) => setPartialAmountInput(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="e.g. 20000"
                    className="min-h-[36px] w-32 rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={isUpdatingStatus || !partialAmountInput}
                    className={`btn-lift inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50 ${
                      isUpdatingStatus ? 'btn-loading' : ''
                    }`}
                  >
                    {isUpdatingStatus ? (
                      <Loader2 className="h-3.5 w-3.5 spin-fast" aria-hidden="true" />
                    ) : (
                      <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Record Payment</span>
                  </button>
                </form>
              )}

              {statusFeedback && (
                <p className="toast-enter text-xs font-medium text-emerald-700">{statusFeedback}</p>
              )}
            </div>
          </section>

          {/* Reminders & Statutory Escalation Panel (Moved Above Document Vault for immediate visibility) */}
          <section className="card-surface space-y-4 p-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Reminders &amp; Statutory Escalation
              </h2>
              <p className="text-xs text-slate-500">
                Free WhatsApp &amp; mailto reminders are always available. Pro sends automated Resend staged emails &amp; Section 37(2)(g) CA alerts.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-tactile inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Share on WhatsApp (Free)</span>
              </a>

              <a
                href={mailtoHref}
                className="btn-tactile inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Mail className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>Basic Email (mailto:)</span>
              </a>
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="reminder-recipient-email" className="text-xs font-medium text-slate-600">
                  Recipient Email:
                </label>
                <input
                  id="reminder-recipient-email"
                  type="email"
                  value={recipientEmailInput}
                  onChange={(e) => setRecipientEmailInput(e.target.value)}
                  placeholder="accounts@buyer.in"
                  className="min-h-[36px] flex-1 min-w-[200px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                />
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={sendingStage !== null}
                  onClick={() => void handleSendReminder('pre_due')}
                  className={`btn-lift inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer disabled:opacity-60 ${
                    sendingStage === 'pre_due' ? 'btn-loading' : ''
                  }`}
                >
                  {sendingStage === 'pre_due' ? (
                    <Loader2 className="h-3.5 w-3.5 spin-fast" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Send Pre-Due Email</span>
                </button>

                <button
                  type="button"
                  disabled={sendingStage !== null}
                  onClick={() => void handleSendReminder('due_smart_link')}
                  className={`btn-lift inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer disabled:opacity-60 ${
                    sendingStage === 'due_smart_link' ? 'btn-loading' : ''
                  }`}
                >
                  {sendingStage === 'due_smart_link' ? (
                    <Loader2 className="h-3.5 w-3.5 spin-fast" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Send Smart Link Email</span>
                </button>

                <button
                  type="button"
                  disabled={sendingStage !== null}
                  onClick={() => void handleSendReminder('overdue_37_2_g')}
                  className={`btn-lift inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-60 ${
                    sendingStage === 'overdue_37_2_g' ? 'btn-loading' : ''
                  }`}
                >
                  {sendingStage === 'overdue_37_2_g' ? (
                    <Loader2 className="h-3.5 w-3.5 spin-fast" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Send 37(2)(g) CA Alert</span>
                </button>
              </div>
            </div>

            {reminderStatus && (
              <p role="status" className="toast-enter rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
                {reminderStatus}
              </p>
            )}
            {reminderError && (
              <p role="alert" className="toast-enter rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                {reminderError}
              </p>
            )}

            <div className="space-y-2 border-t border-slate-200 pt-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Audit Trail ({invoice.reminder_logs.length})
              </h3>
              {invoice.reminder_logs.length === 0 ? (
                <p className="text-xs text-slate-500">No automated reminders logged yet.</p>
              ) : (
                <ul className="space-y-2">
                  {invoice.reminder_logs.map((log, idx) => (
                    <li
                      key={`${log.sent_at}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-indigo-700">
                          {log.stage}
                        </span>
                        <span className="mx-2 text-slate-400">·</span>
                        <span className="font-medium text-slate-800">{log.recipient}</span>
                        {log.note ? (
                          <p className="text-[11px] text-slate-500">{log.note}</p>
                        ) : null}
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        {new Date(log.sent_at).toLocaleString('en-IN')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Document Vault & SHA-256 Delivery Proof */}
          <section className="card-surface space-y-5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Document Vault &amp; Delivery Proof
                </h2>
                <p className="text-xs text-slate-500">
                  Attach POs, signed challans, and receipts; immutable SHA-256 buyer handshake proof is sealed below.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Document type"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                >
                  <option value="purchase_order">Purchase Order</option>
                  <option value="challan">Delivery Challan</option>
                  <option value="receipt">Payment Receipt</option>
                  <option value="eway_bill">E-Way Bill</option>
                </select>

                <label
                  className={`btn-tactile inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 ${
                    isUploadingDoc ? 'btn-loading' : ''
                  }`}
                >
                  {isUploadingDoc ? (
                    <Loader2 className="h-3.5 w-3.5 spin-fast" aria-hidden="true" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  )}
                  <span>Attach Document</span>
                  <input type="file" onChange={handleUploadDocument} className="sr-only" />
                </label>
              </div>
            </div>

            {docStatus && (
              <p className="toast-enter text-xs font-medium text-emerald-700">{docStatus}</p>
            )}

            {invoice.documents.length > 0 ? (
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {invoice.documents.map((doc, idx) => (
                  <li
                    key={`${doc.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                        <span className="truncate font-medium text-slate-900">{doc.name}</span>
                      </div>
                      <span className="ml-6 block text-[10px] font-medium uppercase tracking-wider text-slate-500">
                        {doc.type.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-indigo-600 hover:underline"
                      >
                        Open
                      </a>
                      <button
                        type="button"
                        aria-label={`Remove ${doc.name}`}
                        onClick={() => void handleDeleteDocument(idx)}
                        className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-500">
                No POs or receipts attached yet.
              </p>
            )}

            {invoice.delivery_handshake ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    SHA-256 Delivery Handshake Verified
                  </span>
                  <span className="font-mono text-[11px] text-emerald-800">
                    {invoice.delivery_handshake.verified_email}
                  </span>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={invoice.delivery_handshake.photo_url}
                    alt="Verified delivery photo"
                    className="h-28 w-full rounded-lg border border-slate-200 bg-white object-cover"
                  />
                  <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={invoice.delivery_handshake.signature_data_url}
                      alt="Buyer signature"
                      className="h-16 w-full object-contain"
                    />
                    <span className="font-mono text-[10px] text-slate-500">
                      GPS: {invoice.delivery_handshake.gps_coords ?? 'Not captured'}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-800">
                  <Fingerprint className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span className="break-all">{invoice.delivery_handshake.sha256_hash}</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <span>Delivery Handshake not yet signed by buyer. Share the QR Smart Link on the right.</span>
                <Link href={`/i/${invoice.public_token}`} className="font-semibold underline">
                  Open Buyer Handshake →
                </Link>
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Columns: Machined QR Passport Card */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="bezel-outer">
            <div className="bezel-inner flex flex-col items-center p-6 text-center">
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Smart Invoice QR Link
              </span>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <QRCodeSVG value={smartLink} size={176} level="M" />
              </div>

              <p className="mt-3 w-full break-all rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                {smartLink}
              </p>

              <div className="mt-4 flex w-full flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="btn-lift inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 cursor-pointer"
                >
                  {copied ? (
                    <span className="price-pop inline-flex items-center gap-2 text-emerald-700">
                      <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span>Copied Smart Link!</span>
                    </span>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      <span>Copy Smart Link</span>
                    </>
                  )}
                </button>

                <Link
                  href={`/i/${invoice.public_token}`}
                  className="btn-lift inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  <span>Open Buyer Portal</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {gateFeature && (
        <UpgradeGate
          feature={gateFeature}
          open={true}
          onClose={() => setGateFeature(null)}
        />
      )}
    </div>
  );
}
