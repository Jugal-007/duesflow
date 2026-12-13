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
  open?: boolean;
  onClose?: () => void;
  title?: string;
  description?: string;
  reason?: 'upgrade_pro' | 'requires_udyam' | 'handshake_limit_reached';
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
        <div className="flex items-center gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
              requiresUdyam
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-indigo-200 bg-indigo-50 text-indigo-700'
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
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                requiresUdyam
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
              }`}
            >
              {requiresUdyam ? 'Udyam Verification Required' : 'DuesFlow Pro • ₹999/mo'}
            </span>
            {isModalMode ? (
              <h1
                id={headingId}
                className="mt-1.5 text-lg font-semibold tracking-tight text-slate-900"
              >
                {heading}
              </h1>
            ) : (
              <h2
                id={headingId}
                className="mt-1.5 text-lg font-semibold tracking-tight text-slate-900"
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
            className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <p className="text-sm leading-relaxed text-slate-600">{description}</p>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
        {requiresUdyam ? (
          <ul className="space-y-2">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
              Enforce Income Tax Act Section 37(2)(g) 30% buyer tax disallowance
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
              Auto-accrue 3x RBI statutory compound interest (18.75% p.a.) past 45 days
            </li>
          </ul>
        ) : (
          <ul className="space-y-2">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" aria-hidden="true" />
              Unlimited SHA-256 QR Delivery Handshakes &amp; AI GST PDF extraction
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" aria-hidden="true" />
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
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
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
            className="btn-tactile inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <span>Complete Free Udyam Guide</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => void handleSwitchToPro()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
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
        className="m-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
      >
        {gateContent}
      </dialog>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      className="card-surface mx-auto my-6 max-w-xl p-6"
    >
      {gateContent}
    </section>
  );
}

export default UpgradeGate;
