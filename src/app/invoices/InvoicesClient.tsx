'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatINR } from '@/lib/finance';
import { FREE_HANDSHAKE_LIMIT, canAccess } from '@/lib/gates';
import { getSupabase } from '@/lib/supabase';
import type { Buyer, Invoice, InvoiceWithRelations } from '@/types/database';
import { useWorkspace } from '@/components/PlanSwitcher';
import { UpgradeGate } from '@/components/UpgradeGate';

export interface InvoicesClientProps {
  initialInvoices: InvoiceWithRelations[];
  initialBuyers: Buyer[];
}

function getDaysSince(dateStr: string): number {
  const ms = Date.now() - new Date(dateStr).getTime();
  return Math.max(0, Math.floor(ms / 86400000));
}

export function InvoicesClient({
  initialInvoices,
  initialBuyers,
}: InvoicesClientProps) {
  const { workspace } = useWorkspace();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const modalTitleId = useId();
  const aiInputId = useId();

  const [invoices, setInvoices] = useState<InvoiceWithRelations[]>(initialInvoices);
  const [buyers, setBuyers] = useState<Buyer[]>(initialBuyers);
  const [statusFilter, setStatusFilter] = useState<'all' | Invoice['status']>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [showAiGate, setShowAiGate] = useState(false);
  const [isParsingAi, setIsParsingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState<string | null>(null);

  const [selectedBuyerId, setSelectedBuyerId] = useState<string>(
    initialBuyers[0]?.id ?? 'new'
  );
  const [newBuyerName, setNewBuyerName] = useState('');
  const [newBuyerEmail, setNewBuyerEmail] = useState('');
  const [newBuyerGstin, setNewBuyerGstin] = useState('');
  const [invoiceNo, setInvoiceNo] = useState(`INV-2026-${105 + initialInvoices.length}`);
  const [amount, setAmount] = useState('60000');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [creditDays, setCreditDays] = useState('30');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const canUseAiParse = canAccess('ai_invoice_parse', workspace);
  const handshakeCount = useMemo(
    () => invoices.filter((i) => Boolean(i.delivery_handshake)).length,
    [invoices]
  );

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoice_no.toLowerCase().includes(q) ||
        (inv.buyer?.name ?? '').toLowerCase().includes(q) ||
        (inv.buyer?.gstin ?? '').toLowerCase().includes(q)
      );
    });
  }, [invoices, searchQuery, statusFilter]);

  const handleLoadSampleGst = () => {
    if (!canUseAiParse) {
      setShowAiGate(true);
      return;
    }
    setAiError(null);
    setSelectedBuyerId('new');
    setNewBuyerName('Sardar Patel Infra Ltd');
    setNewBuyerGstin('24AAACS7890K1Z9');
    setNewBuyerEmail('ap@spinfra.in');
    setInvoiceNo(`INV-2026-${108 + invoices.length}`);
    setAmount('92500');
    setIssueDate(new Date().toISOString().slice(0, 10));
    setCreditDays('30');
    setAiSuccess('Loaded sample GST bill fields into the form.');
  };

  const handleDeleteInvoice = async (id: string) => {
    setInvoices((prev) => prev.filter((inv) => inv.id !== id));
    const client = getSupabase();
    if (client) {
      await client.from('invoices').delete().eq('id', id);
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (modalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => setModalOpen(false);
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
        if (pressedOutside && isOutside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      return () => {
        dialog.removeEventListener('close', handleClose);
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => dialog.removeEventListener('close', handleClose);
  }, []);

  const handleAiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!canUseAiParse) {
      setShowAiGate(true);
      e.target.value = '';
      return;
    }

    setIsParsingAi(true);
    setAiError(null);
    setAiSuccess(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('plan', workspace.plan);

      const res = await fetch('/api/ai/parse-invoice', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as {
        buyer_name?: string;
        gstin?: string;
        invoice_no?: string;
        amount?: number;
        issue_date?: string;
        due_date?: string;
        error?: string;
      };

      if (!res.ok) {
        setAiError(data.error ?? 'AI extraction failed.');
        return;
      }

      if (data.invoice_no) setInvoiceNo(data.invoice_no);
      if (data.amount) setAmount(String(Math.round(data.amount)));
      if (data.issue_date) setIssueDate(data.issue_date);

      if (data.issue_date && data.due_date) {
        const diffDays = Math.round(
          (new Date(data.due_date).getTime() - new Date(data.issue_date).getTime()) /
            86400000
        );
        if (diffDays >= 1 && diffDays <= 45) {
          setCreditDays(String(diffDays));
        }
      }

      const extractedName = (data.buyer_name ?? '').trim();
      if (extractedName) {
        const matchedBuyer = buyers.find(
          (b) =>
            b.name.toLowerCase().includes(extractedName.toLowerCase()) ||
            (data.gstin && b.gstin?.toLowerCase() === data.gstin.toLowerCase())
        );
        if (matchedBuyer) {
          setSelectedBuyerId(matchedBuyer.id);
        } else {
          setSelectedBuyerId('new');
          setNewBuyerName(extractedName);
          setNewBuyerGstin(data.gstin ?? '');
          setNewBuyerEmail(
            `accounts@${extractedName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'buyer'}.in`
          );
        }
      }

      setAiSuccess('Gemini 2.5 Flash extracted GST invoice fields into the form.');
    } catch {
      setAiError('Network error while parsing GST invoice.');
    } finally {
      setIsParsingAi(false);
      e.target.value = '';
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = Number(amount);
    const parsedCreditDays = Math.max(1, Math.min(45, Number(creditDays) || 30));

    if (!invoiceNo.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a valid invoice number and positive INR amount.');
      return;
    }

    if (selectedBuyerId === 'new' && (!newBuyerName.trim() || !newBuyerEmail.trim())) {
      setFormError('Enter buyer name and billing email for the new buyer.');
      return;
    }

    setIsSaving(true);

    try {
      const dueDateObj = new Date(issueDate);
      dueDateObj.setDate(dueDateObj.getDate() + parsedCreditDays);
      const dueDate = dueDateObj.toISOString().slice(0, 10);
      const publicToken = `tok-${invoiceNo
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).slice(2, 6)}`;

      const client = getSupabase();
      let buyerRecord: Buyer | undefined = buyers.find((b) => b.id === selectedBuyerId);

      if (selectedBuyerId === 'new') {
        const tempBuyer: Buyer = {
          id: crypto.randomUUID(),
          name: newBuyerName.trim(),
          email: newBuyerEmail.trim(),
          phone: null,
          gstin: newBuyerGstin.trim() || null,
          avg_delay_days: 0,
          on_time_rate: 100,
          dispute_count: 0,
          created_at: new Date().toISOString(),
        };

        if (client) {
          const { data: insertedBuyer, error: buyerErr } = await client
            .from('buyers')
            .insert({
              name: tempBuyer.name,
              email: tempBuyer.email,
              gstin: tempBuyer.gstin,
            })
            .select('*')
            .single();

          if (!buyerErr && insertedBuyer) {
            buyerRecord = insertedBuyer as Buyer;
          } else {
            buyerRecord = tempBuyer;
          }
        } else {
          buyerRecord = tempBuyer;
        }

        setBuyers((prev) => [...prev, buyerRecord!]);
      }

      if (!buyerRecord) {
        setFormError('Please select a valid buyer.');
        return;
      }

      const newInvoicePayload = {
        buyer_id: buyerRecord.id,
        invoice_no: invoiceNo.trim(),
        amount: parsedAmount,
        paid_amount: 0,
        issue_date: issueDate,
        credit_days: parsedCreditDays,
        due_date: dueDate,
        status: 'pending' as const,
        public_token: publicToken,
        early_discount_pct: 2,
        early_discount_days: 10,
        mandate_status: 'none' as const,
        documents: [],
        reminder_logs: [],
      };

      let createdInvoice: InvoiceWithRelations;

      if (client) {
        const { data: insertedInv, error: invErr } = await client
          .from('invoices')
          .insert(newInvoicePayload)
          .select('*')
          .single();

        if (!invErr && insertedInv) {
          createdInvoice = {
            ...(insertedInv as Invoice),
            amount: Number(insertedInv.amount),
            paid_amount: Number(insertedInv.paid_amount ?? 0),
            credit_days: Number(insertedInv.credit_days),
            early_discount_pct: Number(insertedInv.early_discount_pct ?? 2),
            early_discount_days: Number(insertedInv.early_discount_days ?? 10),
            buyer: buyerRecord,
            delivery_handshake: null,
          };
        } else {
          createdInvoice = {
            ...newInvoicePayload,
            id: crypto.randomUUID(),
            created_at: new Date().toISOString(),
            buyer: buyerRecord,
            delivery_handshake: null,
          };
        }
      } else {
        createdInvoice = {
          ...newInvoicePayload,
          id: crypto.randomUUID(),
          created_at: new Date().toISOString(),
          buyer: buyerRecord,
          delivery_handshake: null,
        };
      }

      setInvoices((prev) => [createdInvoice, ...prev]);
      setModalOpen(false);
      setAiSuccess(null);
      setAiError(null);
    } catch {
      setFormError('Unexpected error while saving invoice.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="animate-fade-up space-y-6 pb-10">
      {/* Header */}
      <section className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs">
            <FileText className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Programmable Ledger &amp; Statutory Countdown
          </span>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Invoices &amp; AI Ingestion
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Create invoices manually on Starter or auto-extract GST PDFs via Gemini 2.5 Flash on Pro. Track 15/45-day MSMED ceilings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-lift inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Invoice</span>
        </button>
      </section>

      {/* Filter Tabs + Search + Quota Meter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs"
          role="group"
          aria-label="Filter invoices by status"
        >
          {(['all', 'pending', 'overdue', 'partially_paid', 'paid'] as const).map((status) => {
            const active = statusFilter === status;
            const label =
              status === 'all'
                ? 'All'
                : status === 'partially_paid'
                ? 'Partial'
                : status.charAt(0).toUpperCase() + status.slice(1);
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(status)}
                className={`btn-tactile min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-2xs">
            Handshakes:{' '}
            <strong className="font-mono text-slate-900">
              {workspace.plan === 'pro'
                ? `${handshakeCount} (Unlimited)`
                : `${handshakeCount} / ${FREE_HANDSHAKE_LIMIT} Free`}
            </strong>
          </span>

          <search className="relative">
            <label htmlFor="invoice-search" className="sr-only">
              Search invoices
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="invoice-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice # or buyer..."
              className="min-h-[38px] w-56 rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </search>
        </div>
      </div>

      {/* Invoices Table */}
      <section className="card-surface overflow-hidden">
        <div tabIndex={0} role="region" aria-label="All invoices table" className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-6 py-3.5">Invoice</th>
                <th scope="col" className="px-4 py-3.5">Buyer</th>
                <th scope="col" className="px-4 py-3.5 text-right">Amount</th>
                <th scope="col" className="px-4 py-3.5">45-Day Statutory Window</th>
                <th scope="col" className="px-4 py-3.5">Status</th>
                <th scope="col" className="px-4 py-3.5">Handshake</th>
                <th scope="col" className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInvoices.map((inv) => {
                const elapsed = getDaysSince(inv.issue_date);
                const remaining45 = 45 - elapsed;
                const progressPct = Math.min(100, Math.round((elapsed / 45) * 100));
                return (
                  <tr key={inv.id} className="row-interactive">
                    <th scope="row" className="px-6 py-4 font-mono font-semibold text-slate-900">
                      <Link href={`/invoices/${inv.id}`} className="hover:text-emerald-700 hover:underline">
                        {inv.invoice_no}
                      </Link>
                    </th>
                    <td className="px-4 py-4">
                      <div className="font-medium text-slate-900">{inv.buyer?.name ?? 'Buyer'}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {inv.buyer?.gstin ?? inv.buyer?.email ?? ''}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(inv.amount)}
                    </td>
                    <td className="px-4 py-4">
                      {inv.status === 'paid' ? (
                        <span className="font-medium text-emerald-700">Settled</span>
                      ) : (
                        <div className="w-36 space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className={remaining45 < 0 ? 'font-semibold text-rose-600' : 'text-slate-600'}>
                              {remaining45 >= 0 ? `${remaining45}d left` : `+${Math.abs(remaining45)}d overdue`}
                            </span>
                            <span className="font-mono text-slate-500">{elapsed}/45d</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`progress-fill h-full rounded-full ${
                                remaining45 < 0 ? 'bg-rose-600' : elapsed > 30 ? 'bg-amber-500' : 'bg-emerald-600'
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          inv.status === 'paid'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : inv.status === 'overdue'
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : inv.status === 'partially_paid'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {inv.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      {inv.delivery_handshake ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Verified
                        </span>
                      ) : (
                        <span className="text-slate-400">Awaiting</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="btn-tactile rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Manage &amp; Vault
                        </Link>
                        <Link
                          href={`/i/${inv.public_token}`}
                          className="btn-tactile inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <span>Portal</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          aria-label={`Delete ${inv.invoice_no}`}
                          onClick={() => void handleDeleteInvoice(inv.id)}
                          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Native Add Invoice Modal Dialog */}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby={modalTitleId}
        className="m-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 id={modalTitleId} className="text-lg font-semibold text-slate-900">
              Create Smart MSME Invoice
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Auto-fill from a GST invoice PDF/image with Gemini Pro or enter details manually.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Close add invoice dialog"
            className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* AI GST PDF Auto-Fill Dropzone */}
        <div className="mt-4 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  AI Auto-Fill from GST PDF / Image (Pro)
                </p>
                <p className="text-[11px] text-slate-600">
                  Gemini 2.5 Flash extracts Buyer, GSTIN, Invoice #, Amount &amp; Dates.
                </p>
              </div>
            </div>

            {canUseAiParse ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleLoadSampleGst}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                >
                  Sample GST Bill
                </button>
                <label
                  htmlFor={aiInputId}
                  className={`btn-lift inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 ${
                    isParsingAi ? 'btn-loading' : ''
                  }`}
                >
                  {isParsingAi ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 spin-fast" aria-hidden="true" />
                      <span>Extracting...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload PDF/Image</span>
                    </>
                  )}
                </label>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAiGate(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unlock AI Auto-Fill</span>
              </button>
            )}
            <input
              id={aiInputId}
              type="file"
              accept="application/pdf,image/*"
              onChange={handleAiUpload}
              className="sr-only"
            />
          </div>

          {aiSuccess && (
            <p className="toast-enter mt-2.5 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {aiSuccess}
            </p>
          )}
          {aiError && (
            <p className="toast-enter mt-2.5 flex items-center gap-1.5 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {aiError}
            </p>
          )}
        </div>

        {/* Manual Form */}
        <form method="POST" onSubmit={handleCreateInvoice} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="buyer-select" className="block text-xs font-medium text-slate-700">
              Buyer
            </label>
            <select
              id="buyer-select"
              name="buyerId"
              value={selectedBuyerId}
              onChange={(e) => setSelectedBuyerId(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              {buyers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.gstin ?? b.email})
                </option>
              ))}
              <option value="new">+ Add New B2B Buyer</option>
            </select>
          </div>

          {selectedBuyerId === 'new' && (
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="new-buyer-name" className="block text-[11px] font-medium text-slate-700">
                  Buyer Name *
                </label>
                <input
                  id="new-buyer-name"
                  type="text"
                  required
                  value={newBuyerName}
                  onChange={(e) => setNewBuyerName(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="new-buyer-email" className="block text-[11px] font-medium text-slate-700">
                  Email *
                </label>
                <input
                  id="new-buyer-email"
                  type="email"
                  required
                  value={newBuyerEmail}
                  onChange={(e) => setNewBuyerEmail(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="new-buyer-gstin" className="block text-[11px] font-medium text-slate-700">
                  GSTIN
                </label>
                <input
                  id="new-buyer-gstin"
                  type="text"
                  value={newBuyerGstin}
                  onChange={(e) => setNewBuyerGstin(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900"
                />
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="inv-no" className="block text-xs font-medium text-slate-700">
                Invoice Number *
              </label>
              <input
                id="inv-no"
                type="text"
                required
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="inv-amount" className="block text-xs font-medium text-slate-700">
                Amount (INR ₹) *
              </label>
              <input
                id="inv-amount"
                type="text"
                inputMode="numeric"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="inv-issue-date" className="block text-xs font-medium text-slate-700">
                Issue Date *
              </label>
              <input
                id="inv-issue-date"
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="inv-credit-days" className="block text-xs font-medium text-slate-700">
                Credit Terms (1–45 Days MSMED Cap)
              </label>
              <input
                id="inv-credit-days"
                type="text"
                inputMode="numeric"
                required
                value={creditDays}
                onChange={(e) => setCreditDays(e.target.value.replace(/[^0-9]/g, ''))}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="toast-enter rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className={`btn-lift inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60 ${
                isSaving ? 'btn-loading' : ''
              }`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 spin-fast" aria-hidden="true" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create &amp; Generate Smart Link</span>
              )}
            </button>
          </div>
        </form>
      </dialog>

      <UpgradeGate
        feature="ai_invoice_parse"
        open={showAiGate}
        onClose={() => setShowAiGate(false)}
      />
    </div>
  );
}
