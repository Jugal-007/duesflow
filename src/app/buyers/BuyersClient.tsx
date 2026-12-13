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
      badge: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
      bar: 'bg-emerald-500',
      text: 'text-emerald-300',
      Icon: ShieldCheck,
    };
  }
  if (tier === 'amber') {
    return {
      badge: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
      bar: 'bg-amber-500',
      text: 'text-amber-300',
      Icon: AlertTriangle,
    };
  }
  return {
    badge: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
    bar: 'bg-rose-500',
    text: 'text-rose-300',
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
    <div className="animate-fade-up space-y-8 pb-12">
      <section className="flex flex-col gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900 px-3 py-1 text-[11px] font-medium text-slate-300">
            <Users className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
            B2B Credit Counterparty Intelligence
          </span>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Buyers &amp; Reliability Scores
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            {hasProScoring
              ? 'Full 0–100 credit risk scores and credit enforcement rules active across all B2B buyers.'
              : 'Starter shows basic Avg. Days Late badges. Upgrade to Pro for 0–100 Reliability Scores and credit risk guardrails.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-slate-300">
            Total Buyers: <strong className="font-mono text-white">{enrichedBuyers.length}</strong>
          </span>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Buyer</span>
          </button>
        </div>
      </section>

      {!hasProScoring ? (
        <UpgradeGate feature="buyer_reliability_score" />
      ) : (
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 px-4 py-3">
            <span className="text-slate-400">Reliable (80–100)</span>
            <p className="mt-0.5 font-mono text-lg font-bold text-emerald-300">{tierCounts.green}</p>
          </div>
          <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 px-4 py-3">
            <span className="text-slate-400">Slow Payer (50–79)</span>
            <p className="mt-0.5 font-mono text-lg font-bold text-amber-300">{tierCounts.amber}</p>
          </div>
          <div className="rounded-xl border border-rose-500/25 bg-rose-950/20 px-4 py-3">
            <span className="text-slate-400">High Risk (&lt;50)</span>
            <p className="mt-0.5 font-mono text-lg font-bold text-rose-300">{tierCounts.red}</p>
          </div>
        </div>
      )}

      <section
        aria-label="Buyer profiles"
        className="grid grid-cols-1 gap-5 md:grid-cols-2"
      >
        {enrichedBuyers.map(({ buyer, invoiceCount, totalExposure, totalBilled, scoreData }) => {
          const styles = getTierStyles(scoreData.tier);
          const TierIcon = styles.Icon;

          return (
            <article key={buyer.id} className="bezel-outer">
              <div className="bezel-inner flex h-full flex-col justify-between gap-5 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      {buyer.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {buyer.email}
                      {buyer.gstin ? ` • GSTIN ${buyer.gstin}` : ''}
                    </p>
                  </div>

                  {/* Always visible on Free & Pro: Avg Days Late Badge */}
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                      buyer.avg_delay_days <= 0
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : buyer.avg_delay_days <= 10
                        ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {buyer.avg_delay_days > 0
                      ? `+${buyer.avg_delay_days}d Avg Late`
                      : `${Math.abs(buyer.avg_delay_days)}d Early`}
                  </span>
                </div>

                {/* Basic Metrics */}
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
                    <span className="block text-[11px] text-slate-400">Open Exposure</span>
                    <span className="mt-0.5 block font-mono font-semibold text-white tabular-nums">
                      {formatINR(totalExposure)}
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
                    <span className="block text-[11px] text-slate-400">On-Time Rate</span>
                    <span className="mt-0.5 block font-mono font-semibold text-slate-200 tabular-nums">
                      {buyer.on_time_rate}%
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
                    <span className="block text-[11px] text-slate-400">Disputes / Inv</span>
                    <span className="mt-0.5 block font-mono font-semibold text-slate-200 tabular-nums">
                      {buyer.dispute_count} / {invoiceCount}
                    </span>
                  </div>
                </div>

                {/* Pro Section: Full 0-100 Reliability Score & Recommendation */}
                {hasProScoring ? (
                  <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <TierIcon className={`h-4 w-4 ${styles.text}`} aria-hidden="true" />
                        <span className="text-xs font-semibold text-slate-200">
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

                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${styles.bar}`}
                        style={{ width: `${scoreData.score}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">
                        Policy: <strong className="text-slate-200">{scoreData.recommendation}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleAdjustDispute(buyer, 1)}
                          className="rounded border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                        >
                          + Dispute
                        </button>
                        {buyer.dispute_count > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleAdjustDispute(buyer, -1)}
                            className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer"
                          >
                            Resolve
                          </button>
                        )}
                        <span className="font-mono text-[11px] text-slate-500">
                          Billed {formatINR(totalBilled)}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-800 bg-slate-950/50 px-4 py-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                      0–100 Reliability Score &amp; Credit Guardrail locked on Starter
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-indigo-300">
                      <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                      Pro
                    </span>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* Add Buyer Modal */}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby={modalTitleId}
        className="m-auto w-full max-w-md rounded-2xl border border-slate-700/80 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h1 id={modalTitleId} className="text-base font-semibold text-white">
            Add B2B Buyer Profile
          </h1>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Close add buyer dialog"
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleAddBuyer} className="mt-4 space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="buyer-name" className="block text-xs text-slate-200">
              Company / Buyer Name *
            </label>
            <input
              id="buyer-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Gujarat Timber Hub"
              className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="buyer-email" className="block text-xs text-slate-200">
              Accounts / Billing Email *
            </label>
            <input
              id="buyer-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="accounts@company.in"
              className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="buyer-gstin" className="block text-xs text-slate-200">
                GSTIN
              </label>
              <input
                id="buyer-gstin"
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="24AABCA1234F1Z5"
                className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-xs text-white"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="buyer-delay" className="block text-xs text-slate-200">
                Historical Avg Delay (d)
              </label>
              <input
                id="buyer-delay"
                type="text"
                inputMode="numeric"
                value={avgDelayDays}
                onChange={(e) => setAvgDelayDays(e.target.value.replace(/[^0-9-]/g, ''))}
                className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="buyer-phone" className="block text-xs text-slate-200">
              WhatsApp Phone
            </label>
            <input
              id="buyer-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919825011223"
              className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-xs text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-800 px-3.5 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-500 cursor-pointer"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>Save Buyer</span>
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
