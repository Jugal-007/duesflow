'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '@/components/PlanSwitcher';

interface UdyamStep {
  id: string;
  stepNumber: number;
  title: string;
  subtitle: string;
  detail: string;
  docHint: string;
}

const UDYAM_STEPS: UdyamStep[] = [
  {
    id: 'aadhaar',
    stepNumber: 1,
    title: 'Aadhaar Verification of Proprietor / Partner',
    subtitle: 'OTP validation against UIDAI records',
    detail:
      'Enter the 12-digit Aadhaar number of the business proprietor, managing partner, or authorized director and validate via registered mobile OTP.',
    docHint: 'Requires Aadhaar linked mobile number',
  },
  {
    id: 'pan',
    stepNumber: 2,
    title: 'PAN & Legal Entity Verification',
    subtitle: 'Automated CBDT PAN & ITR data fetch',
    detail:
      'Select your organisation type (Proprietorship, Partnership, LLP, or Pvt Ltd) and verify your business PAN directly against Income Tax databases.',
    docHint: 'PAN card of enterprise / proprietor',
  },
  {
    id: 'gstin',
    stepNumber: 3,
    title: 'GSTIN & Turnover Auto-Sync',
    subtitle: 'Micro / Small / Medium classification',
    detail:
      'Link your 15-digit GSTIN so the portal automatically imports annual turnover and plant/machinery investment to certify Micro or Small MSME status.',
    docHint: '15-char GSTIN (e.g. 24AAACB1234F1Z5)',
  },
  {
    id: 'nic',
    stepNumber: 4,
    title: 'Select Primary NIC Business Code',
    subtitle: 'Manufacturing & B2B supply classification',
    detail:
      'Choose your 2-digit / 5-digit National Industrial Classification (NIC) code — for example, 31001 for Furniture Manufacturing & Joinery.',
    docHint: 'e.g. NIC 31001 — Manufacture of Furniture',
  },
  {
    id: 'filing',
    stepNumber: 5,
    title: 'Zero-Fee Official Portal Filing & Certificate',
    subtitle: 'Instant UDYAM-XX-00-0000000 generation',
    detail:
      'Submit final OTP on the official Ministry of MSME portal (udyamregistration.gov.in). Registration is 100% free — ₹0 government fee.',
    docHint: 'Instant downloadable Udyam Certificate',
  },
];

export default function UdyamGuidePage() {
  const { workspace, setUdyamRegistered, setUdyamNumber, isUpdating } = useWorkspace();
  const [completedIds, setCompletedIds] = useState<string[]>(() =>
    workspace.udyam_registered ? UDYAM_STEPS.map((s) => s.id) : ['aadhaar', 'pan']
  );
  const [udyamInput, setUdyamInput] = useState<string>(
    workspace.udyam_number ?? 'UDYAM-GJ-24-0018492'
  );

  const toggleStep = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const progressPct = Math.round((completedIds.length / UDYAM_STEPS.length) * 100);

  const handleSimulateVerify = async () => {
    setCompletedIds(UDYAM_STEPS.map((s) => s.id));
    if (udyamInput.trim()) {
      await setUdyamNumber(udyamInput.trim());
    }
    await setUdyamRegistered(true);
  };

  return (
    <div className="animate-fade-up mx-auto max-w-4xl space-y-8 pb-12">
      {/* Header */}
      <section className="flex flex-col gap-5 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Free MSME Onboarding Funnel • ₹0 Govt Fee
          </span>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Guided Udyam Registration
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Complete Udyam registration in 5 steps to unlock Section 37(2)(g) buyer tax-disallowance leverage, 3x RBI statutory compound interest, and MSME Samadhaan legal packets.
          </p>
        </div>

        <a
          href="https://udyamregistration.gov.in"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <span>Official Portal</span>
          <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        </a>
      </section>

      {/* Progress & Live Verification Banner */}
      <section className="bezel-outer">
        <div className="bezel-inner flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">
                Onboarding Readiness ({completedIds.length} of {UDYAM_STEPS.length} steps)
              </span>
              <span className="font-mono font-bold text-emerald-400">{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-400">
              {workspace.udyam_registered
                ? `Workspace is verified under ${workspace.udyam_number ?? 'UDYAM-GJ-24-0018492'}.`
                : 'Workspace is currently Unregistered — flip Udyam status below to test Section 37(2)(g) enforcement.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label htmlFor="udyam-number-input" className="text-[11px] text-slate-400">
                Udyam Certificate #:
              </label>
              <input
                id="udyam-number-input"
                type="text"
                value={udyamInput}
                onChange={(e) => setUdyamInput(e.target.value.toUpperCase())}
                placeholder="UDYAM-GJ-24-0018492"
                className="min-h-[34px] w-48 rounded-lg border border-slate-700 bg-slate-950 px-2.5 font-mono text-xs text-white"
              />
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => void setUdyamNumber(udyamInput)}
                className="min-h-[34px] rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Save ID
              </button>
            </div>
          </div>

          <div className="shrink-0">
            {workspace.udyam_registered ? (
              <div className="flex flex-col items-start gap-2 sm:items-end">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200">
                  <BadgeCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  Udyam Verified Active
                </span>
                <Link
                  href="/invoices"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200"
                >
                  <span>Go enforce on overdue invoices</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => void handleSimulateVerify()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-500 cursor-pointer disabled:opacity-60"
              >
                {isUpdating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Simulate Udyam Verification</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 5-Step Checklist */}
      <section aria-label="5-step Udyam registration checklist" className="space-y-3.5">
        {UDYAM_STEPS.map((step) => {
          const checked = completedIds.includes(step.id);
          return (
            <div key={step.id} className="bezel-outer">
              <label className="bezel-inner flex cursor-pointer items-start gap-4 p-4 transition-colors hover:bg-slate-900/95 sm:p-5">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleStep(step.id)}
                  className="mt-1 h-5 w-5 shrink-0 accent-emerald-500 cursor-pointer"
                />
                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-white">
                      <span className="font-mono text-xs text-emerald-400">
                        0{step.stepNumber}.
                      </span>
                      {step.title}
                    </span>
                    {checked && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Ready
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-indigo-300">{step.subtitle}</p>
                  <p className="text-xs leading-relaxed text-slate-400">{step.detail}</p>
                  <p className="pt-1 font-mono text-[11px] text-slate-500">
                    Checklist item: {step.docHint}
                  </p>
                </div>
              </label>
            </div>
          );
        })}
      </section>
    </div>
  );
}
