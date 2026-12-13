'use client';

import React, { useEffect, useId, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, Crown, Lock, ShieldCheck, X } from 'lucide-react';
import {
  evaluateGate,
  type GateContext,
  type GatedFeature,
} from '@/lib/gates';
import { useWorkspace } from '@/components/PlanSwitcher';

export interface UpgradeGateProps {
  feature?: GatedFeature;
  context?: GateContext;
  /** Optional controlled modal mode: when defined, renders inside a native modal <dialog>. */
  open?: boolean;
  onClose?: () => void;
  /** Optional overrides for custom gate copy. */
  title?: string;
  description?: string;
  reason?: 'upgrade_pro' | 'requires_udyam' | 'handshake_limit_reached';
  /** Optional children: rendered directly when the feature gate allows access. */
  children?: React.ReactNode;
}

export function UpgradeGate({
  feature = 'cashflow_forecast',
  context,
  open,
  onClose,
  title: titleOverride,
  description: descriptionOverride,
  reason: reasonOverride,
  children,
}: UpgradeGateProps) {
  const { workspace, setPlan, isUpdating } = useWorkspace();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const headingId = useId();

  const evaluation = evaluateGate(feature, workspace, context);
  const reason = reasonOverride ?? evaluation.reason;
  const heading = titleOverride ?? evaluation.title;
  const description = descriptionOverride ?? evaluation.description;
  const isModalMode = open !== undefined;

  useEffect(() => {
    if (!isModalMode) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [isModalMode, open]);

  // Fallback light-dismiss for browsers without native <dialog closedby="any">
  useEffect(() => {
    if (!isModalMode) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onClose?.();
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
  }, [isModalMode, onClose]);

  if (!isModalMode && evaluation.allowed && children !== undefined) {
    return <>{children}</>;
  }

  const requiresUdyam = reason === 'requires_udyam';

  const handleSwitchToPro = async () => {
    await setPlan('pro');
    if (isModalMode) {
      dialogRef.current?.close();
    }
  };

  const gateContent = (
    <div className="relative flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
              requiresUdyam
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-400'
            }`}
          >
            {requiresUdyam ? (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Lock className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                requiresUdyam
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-indigo-500/15 text-indigo-300'
              }`}
            >
              {requiresUdyam ? 'Udyam Verification Required' : 'DuesFlow Pro • ₹999/mo'}
            </span>
            {isModalMode ? (
              <h1
                id={headingId}
                className="mt-1 text-lg font-semibold tracking-tight text-slate-100"
              >
                {heading}
              </h1>
            ) : (
              <h2
                id={headingId}
                className="mt-1 text-lg font-semibold tracking-tight text-slate-100"
              >
                {heading}
              </h2>
            )}
          </div>
        </div>

        {isModalMode && (
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close upgrade dialog"
            className="rounded-lg border border-slate-700/80 bg-slate-800/80 p-1.5 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <p className="text-sm leading-relaxed text-slate-300">{description}</p>

      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs text-slate-300">
        {requiresUdyam ? (
          <ul className="space-y-1.5">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              Enforce Income Tax Act Section 37(2)(g) 30% buyer tax disallowance
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              Auto-accrue 3x RBI statutory compound interest (18.75% p.a.) past 45 days
            </li>
          </ul>
        ) : (
          <ul className="space-y-1.5">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" aria-hidden="true" />
              Unlimited SHA-256 QR Delivery Handshakes &amp; AI GST PDF extraction
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" aria-hidden="true" />
              30-day Delay-Adjusted Cash-Flow Runway &amp; 1-click MSME Samadhaan Packets
            </li>
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        {isModalMode && (
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-lg border border-slate-700 bg-slate-800/60 px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            Stay on Starter
          </button>
        )}

        {requiresUdyam ? (
          <Link
            href="/udyam"
            onClick={() => {
              if (isModalMode) dialogRef.current?.close();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
          >
            <span>Complete Free Udyam Guide</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => void handleSwitchToPro()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 cursor-pointer disabled:opacity-60"
          >
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Activate Pro Demo (₹999/mo)</span>
          </button>
        )}
      </div>
    </div>
  );

  if (isModalMode) {
    return (
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby={headingId}
        className="m-auto w-full max-w-lg rounded-2xl border border-slate-700/80 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        {gateContent}
      </dialog>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      className="mx-auto my-8 max-w-xl rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-xl"
    >
      {gateContent}
    </section>
  );
}

export default UpgradeGate;
