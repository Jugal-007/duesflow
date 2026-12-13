'use client';

import React, { useMemo } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { calculateBuyerScore, formatINR } from '@/lib/finance';
import { canAccess } from '@/lib/gates';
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

  const enrichedBuyers = useMemo(() => {
    return initialBuyers.map((buyer) => {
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
  }, [initialBuyers, initialInvoices]);

  return (
    <div className="space-y-8 pb-12">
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

        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-slate-300">
            Total Buyers: <strong className="font-mono text-white">{enrichedBuyers.length}</strong>
          </span>
        </div>
      </section>

      {!hasProScoring && (
        <UpgradeGate feature="buyer_reliability_score" />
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

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">
                        Policy: <strong className="text-slate-200">{scoreData.recommendation}</strong>
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        Total Billed {formatINR(totalBilled)}
                      </span>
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
    </div>
  );
}
