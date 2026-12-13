'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Loader2,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { calculateBuyerScore, formatINR } from '@/lib/finance';
import { canAccess } from '@/lib/gates';
import { getSupabase } from '@/lib/supabase';
import type { Buyer, InvoiceWithRelations } from '@/types/database';
import { useWorkspace } from '@/components/PlanSwitcher';
import { UpgradeGate } from '@/components/UpgradeGate';

export interface BuyersClientProps {
  initialBuyers: Buyer[];
  initialInvoices: InvoiceWithRelations[];
}

function getTierStyles(tier: 'green' | 'amber' | 'red') {
  if (tier === 'green') {
    return {
      badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      bar: 'bg-emerald-600',
      text: 'text-emerald-700',
      Icon: ShieldCheck,
    };
  }
  if (tier === 'amber') {
    return {
      badge: 'border-amber-200 bg-amber-50 text-amber-800',
      bar: 'bg-amber-500',
      text: 'text-amber-700',
      Icon: AlertTriangle,
    };
  }
  return {
    badge: 'border-rose-200 bg-rose-50 text-rose-700',
    bar: 'bg-rose-600',
    text: 'text-rose-700',
    Icon: ShieldAlert,
  };
}

export function BuyersClient({
  initialBuyers,
  initialInvoices,
}: BuyersClientProps) {
  const { workspace } = useWorkspace();
  const hasProScoring = canAccess('buyer_reliability_score', workspace);

  const [buyers, setBuyers] = useState<Buyer[]>(initialBuyers);
  const [modalOpen, setModalOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const modalTitleId = useId();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [avgDelayDays, setAvgDelayDays] = useState('0');
  const [isSaving, setIsSaving] = useState(false);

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
    return () => dialog.removeEventListener('close', handleClose);
  }, []);

  const enrichedBuyers = useMemo(() => {
    return buyers.map((buyer) => {
      const buyerInvoices = initialInvoices.filter(
        (inv) => inv.buyer_id === buyer.id
      );
      const totalExposure = buyerInvoices
        .filter((inv) => inv.status !== 'paid')
        .reduce((sum, inv) => sum + Math.max(0, inv.amount - inv.paid_amount), 0);
      const totalBilled = buyerInvoices.reduce((sum, inv) => sum + inv.amount, 0);

      const scoreData = calculateBuyerScore({
        avgDelayDays: buyer.avg_delay_days,
        disputeCount: buyer.dispute_count,
      });

      return {
        buyer,
        invoiceCount: buyerInvoices.length,
        totalExposure,
        totalBilled,
        scoreData,
      };
    });
  }, [buyers, initialInvoices]);

  const tierCounts = useMemo(() => {
    let green = 0;
    let amber = 0;
    let red = 0;
    for (const item of enrichedBuyers) {
      if (item.scoreData.tier === 'green') green += 1;
      else if (item.scoreData.tier === 'amber') amber += 1;
      else red += 1;
    }
    return { green, amber, red };
  }, [enrichedBuyers]);

  const handleAddBuyer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setIsSaving(true);

    try {
      const parsedDelay = Number(avgDelayDays) || 0;
      const newBuyer: Buyer = {
        id: crypto.randomUUID(),
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        gstin: gstin.trim() || null,
        avg_delay_days: parsedDelay,
        on_time_rate: parsedDelay <= 0 ? 100 : Math.max(10, 100 - parsedDelay * 3),
        dispute_count: 0,
        created_at: new Date().toISOString(),
      };

      const client = getSupabase();
      if (client) {
        const { data, error } = await client
          .from('buyers')
          .insert({
            name: newBuyer.name,
            email: newBuyer.email,
            phone: newBuyer.phone,
            gstin: newBuyer.gstin,
            avg_delay_days: newBuyer.avg_delay_days,
            on_time_rate: newBuyer.on_time_rate,
          })
          .select('*')
          .single();

        if (!error && data) {
          newBuyer.id = data.id;
        }
      }

      setBuyers((prev) => [...prev, newBuyer]);
      setModalOpen(false);
      setName('');
      setEmail('');
      setPhone('');
      setGstin('');
      setAvgDelayDays('0');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAdjustDispute = async (buyer: Buyer, delta: number) => {
    const nextDisputes = Math.max(0, buyer.dispute_count + delta);
    setBuyers((prev) =>
      prev.map((b) =>
        b.id === buyer.id ? { ...b, dispute_count: nextDisputes } : b
      )
    );
    const client = getSupabase();
    if (client) {
      await client
        .from('buyers')
        .update({ dispute_count: nextDisputes })
        .eq('id', buyer.id);
    }
  };

  return (
    <div className="animate-fade-up space-y-6 pb-10">
      <section className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs">
            <Users className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            B2B Credit Counterparty Intelligence
          </span>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Buyers &amp; Reliability Scores
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            {hasProScoring
              ? 'Full 0–100 credit risk scores and credit enforcement rules active across all B2B buyers.'
              : 'Starter shows basic Avg. Days Late badges. Upgrade to Pro for 0–100 Reliability Scores and credit guardrails.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-600 shadow-2xs">
            Total Buyers: <strong className="font-mono text-slate-900">{enrichedBuyers.length}</strong>
          </span>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-lift inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Buyer</span>
          </button>
        </div>
      </section>

      {!hasProScoring ? (
        <UpgradeGate feature="buyer_reliability_score" />
      ) : (
        <div className="grid grid-cols-3 gap-4 text-xs">
          <div className="card-surface border-l-4 border-l-emerald-600 px-4 py-3.5">
            <span className="font-medium text-slate-500">Reliable (80–100)</span>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-700">{tierCounts.green}</p>
          </div>
          <div className="card-surface border-l-4 border-l-amber-500 px-4 py-3.5">
            <span className="font-medium text-slate-500">Slow Payer (50–79)</span>
            <p className="mt-1 font-mono text-xl font-bold text-amber-700">{tierCounts.amber}</p>
          </div>
          <div className="card-surface border-l-4 border-l-rose-600 px-4 py-3.5">
            <span className="font-medium text-slate-500">High Risk (&lt;50)</span>
            <p className="mt-1 font-mono text-xl font-bold text-rose-700">{tierCounts.red}</p>
          </div>
        </div>
      )}

      <section
        aria-label="Buyer profiles"
        className="stagger-grid grid grid-cols-1 gap-5 md:grid-cols-2"
      >
        {enrichedBuyers.map(({ buyer, invoiceCount, totalExposure, totalBilled, scoreData }) => {
          const styles = getTierStyles(scoreData.tier);
          const TierIcon = styles.Icon;

          return (
            <article key={buyer.id} className="card-surface card-hover flex flex-col justify-between gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {buyer.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {buyer.email}
                    {buyer.gstin ? (
                      <>
                        {' · GSTIN '}
                        <span className="font-mono text-slate-700">{buyer.gstin}</span>
                      </>
                    ) : null}
                  </p>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                    buyer.avg_delay_days <= 0
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : buyer.avg_delay_days <= 10
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {buyer.avg_delay_days > 0
                    ? `+${buyer.avg_delay_days}d Late`
                    : `${Math.abs(buyer.avg_delay_days)}d Early`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
                  <span className="block text-[11px] text-slate-500">Open Exposure</span>
                  <span className="mt-0.5 block font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(totalExposure)}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
                  <span className="block text-[11px] text-slate-500">On-Time Rate</span>
                  <span className="mt-0.5 block font-mono font-semibold text-slate-900 tabular-nums">
                    {buyer.on_time_rate}%
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
                  <span className="block text-[11px] text-slate-500">Disputes / Inv</span>
                  <span className="mt-0.5 block font-mono font-semibold text-slate-900 tabular-nums">
                    {buyer.dispute_count} / {invoiceCount}
                  </span>
                </div>
              </div>

              {hasProScoring ? (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <TierIcon className={`h-4 w-4 ${styles.text}`} aria-hidden="true" />
                      <span className="text-xs font-semibold text-slate-800">
                        Reliability Score
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${styles.badge}`}
                      >
                        {scoreData.label}
                      </span>
                      <span className={`font-mono text-lg font-bold tabular-nums ${styles.text}`}>
                        {scoreData.score}/100
                      </span>
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`progress-fill h-full rounded-full ${styles.bar}`}
                      style={{ width: `${scoreData.score}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600">
                      Policy: <strong className="text-slate-900">{scoreData.recommendation}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAdjustDispute(buyer, 1)}
                        className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        + Dispute
                      </button>
                      {buyer.dispute_count > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleAdjustDispute(buyer, -1)}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          Resolve
                        </button>
                      )}
                      <span className="font-mono text-[11px] text-slate-500">
                        {formatINR(totalBilled)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                    0–100 Reliability Score &amp; Credit Guardrail locked on Starter
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                    <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                    Pro
                  </span>
                </div>
              )}
            </article>
          );
        })}
      </section>

      {/* Add Buyer Modal */}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby={modalTitleId}
        className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h1 id={modalTitleId} className="text-base font-semibold text-slate-900">
            Add B2B Buyer Profile
          </h1>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Close add buyer dialog"
            className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleAddBuyer} className="mt-4 space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="buyer-name" className="block text-xs font-medium text-slate-700">
              Company / Buyer Name *
            </label>
            <input
              id="buyer-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Gujarat Timber Hub"
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="buyer-email" className="block text-xs font-medium text-slate-700">
              Accounts / Billing Email *
            </label>
            <input
              id="buyer-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="accounts@company.in"
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="buyer-gstin" className="block text-xs font-medium text-slate-700">
                GSTIN
              </label>
              <input
                id="buyer-gstin"
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="24AABCA1234F1Z5"
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="buyer-delay" className="block text-xs font-medium text-slate-700">
                Avg Delay (days)
              </label>
              <input
                id="buyer-delay"
                type="text"
                inputMode="numeric"
                value={avgDelayDays}
                onChange={(e) => setAvgDelayDays(e.target.value.replace(/[^0-9-]/g, ''))}
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="buyer-phone" className="block text-xs font-medium text-slate-700">
              WhatsApp Phone
            </label>
            <input
              id="buyer-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919825011223"
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className={`btn-lift inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-60 ${
                isSaving ? 'btn-loading' : ''
              }`}
            >
              {isSaving ? <Loader2 className="h-4 w-4 spin-fast" aria-hidden="true" /> : null}
              <span>Save Buyer</span>
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
