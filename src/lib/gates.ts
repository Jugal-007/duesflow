import type { WorkspaceSettings } from '@/types/database';

export const FREE_HANDSHAKE_LIMIT = 3;

export type GatedFeature =
  | 'ai_invoice_parse'
  | 'unlimited_handshakes'
  | 'smart_invoice_settlement'
  | 'automated_reminders'
  | 'buyer_reliability_score'
  | 'cashflow_forecast'
  | 'section_37_2_g'
  | 'samadhaan_packet';

export interface GateContext {
  monthlyHandshakesCount?: number;
}

export interface GateEvaluation {
  allowed: boolean;
  reason: 'allowed' | 'upgrade_pro' | 'requires_udyam' | 'handshake_limit_reached';
  title: string;
  description: string;
}

const PRO_ONLY_COPY: Record<GatedFeature, { title: string; description: string }> = {
  ai_invoice_parse: {
    title: 'AI GST Invoice Extraction',
    description:
      'Auto-fill buyer GSTIN, invoice number, amounts, and due dates from PDFs or images with Gemini 2.5 Flash on DuesFlow Pro.',
  },
  unlimited_handshakes: {
    title: 'Monthly Free Handshake Cap Reached',
    description:
      'Starter allows up to 3 cryptographic QR Delivery Handshakes per month. Upgrade to Pro (₹999/mo) for unlimited tamper-proof handshakes.',
  },
  smart_invoice_settlement: {
    title: 'Programmable Smart Invoice Settlement',
    description:
      'Unlock dynamic early-pay discounts, instant simulated UPI settlement, and eNACH / UPI AutoPay mandates on DuesFlow Pro.',
  },
  automated_reminders: {
    title: 'Automated Staged Email Escalations',
    description:
      'Send real staged Resend email reminders and CA-ready Section 37(2)(g) compliance notices automatically on DuesFlow Pro.',
  },
  buyer_reliability_score: {
    title: 'Full Buyer Reliability Score (0–100)',
    description:
      'See full Green / Amber / Red risk scoring and credit order recommendations before dispatching goods on DuesFlow Pro.',
  },
  cashflow_forecast: {
    title: 'Delay-Adjusted 30-Day Cash-Flow Runway',
    description:
      'Predict payroll and rent crunches 21–30 days early by shifting receivables using each buyer’s real historical delay days.',
  },
  section_37_2_g: {
    title: 'Section 37(2)(g) Statutory Tax Enforcement',
    description:
      'Calculate buyer 30% tax disallowance and 3x RBI statutory compound interest on overdue MSME invoices.',
  },
  samadhaan_packet: {
    title: '1-Click MSME Samadhaan Legal Packet',
    description:
      'Export a print-ready legal evidence bundle with SHA-256 delivery proof, statutory interest math, and reminder logs.',
  },
};

export function evaluateGate(
  feature: GatedFeature,
  workspace: Pick<WorkspaceSettings, 'plan' | 'udyam_registered'>,
  context?: GateContext
): GateEvaluation {
  const isPro = workspace.plan === 'pro';
  const copy = PRO_ONLY_COPY[feature];

  if (feature === 'unlimited_handshakes') {
    if (isPro) {
      return { allowed: true, reason: 'allowed', ...copy };
    }
    const used = context?.monthlyHandshakesCount ?? 0;
    if (used < FREE_HANDSHAKE_LIMIT) {
      return { allowed: true, reason: 'allowed', ...copy };
    }
    return {
      allowed: false,
      reason: 'handshake_limit_reached',
      ...copy,
    };
  }

  if (!isPro) {
    return {
      allowed: false,
      reason: 'upgrade_pro',
      ...copy,
    };
  }

  if (
    (feature === 'section_37_2_g' || feature === 'samadhaan_packet') &&
    !workspace.udyam_registered
  ) {
    return {
      allowed: false,
      reason: 'requires_udyam',
      title: 'Udyam Registration Required',
      description:
        'Section 37(2)(g) tax disallowance and 3x RBI MSMED compound interest apply only to Udyam-registered micro and small enterprises. Complete your free Udyam onboarding guide first.',
    };
  }

  return {
    allowed: true,
    reason: 'allowed',
    ...copy,
  };
}

export function canAccess(
  feature: GatedFeature,
  workspace: Pick<WorkspaceSettings, 'plan' | 'udyam_registered'>,
  context?: GateContext
): boolean {
  return evaluateGate(feature, workspace, context).allowed;
}
