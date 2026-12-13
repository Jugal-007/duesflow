import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getSeededFallbackData } from '@/lib/demo-data';
import {
  calculate37_2_gImpact,
  calculateDynamicPrice,
  formatINR,
} from '@/lib/finance';
import { evaluateGate } from '@/lib/gates';
import { DEFAULT_WORKSPACE, getSupabase } from '@/lib/supabase';
import type {
  Buyer,
  Invoice,
  PlanTier,
  ReminderLog,
  ReminderStage,
  WorkspaceSettings,
} from '@/types/database';

interface ReminderBody {
  invoiceId: string;
  stage: ReminderStage;
  recipientEmail: string;
  plan?: PlanTier;
  udyamRegistered?: boolean;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<ReminderBody>;
    const { invoiceId, stage, recipientEmail } = body;

    if (
      !invoiceId ||
      !recipientEmail ||
      (stage !== 'pre_due' &&
        stage !== 'due_smart_link' &&
        stage !== 'overdue_37_2_g')
    ) {
      return NextResponse.json(
        { error: 'invoiceId, valid stage, and recipientEmail are required.' },
        { status: 400 }
      );
    }

    const client = getSupabase();
    let workspace: WorkspaceSettings = DEFAULT_WORKSPACE;

    if (client) {
      const { data: wsData } = await client
        .from('workspace_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (wsData) {
        workspace = {
          id: wsData.id,
          business_name: wsData.business_name,
          plan: wsData.plan === 'free' ? 'free' : 'pro',
          udyam_registered: Boolean(wsData.udyam_registered),
          udyam_number: wsData.udyam_number ?? null,
          current_cash_balance: Number(wsData.current_cash_balance ?? 60000),
          rbi_bank_rate: Number(wsData.rbi_bank_rate ?? 6.25),
        };
      }
    }

    if (body.plan === 'free' || body.plan === 'pro') {
      workspace = { ...workspace, plan: body.plan };
    }
    if (typeof body.udyamRegistered === 'boolean') {
      workspace = { ...workspace, udyam_registered: body.udyamRegistered };
    }

    const reminderGate = evaluateGate('automated_reminders', workspace);
    if (!reminderGate.allowed) {
      return NextResponse.json(
        { error: reminderGate.description, code: 'UPGRADE_PRO' },
        { status: 403 }
      );
    }

    if (stage === 'overdue_37_2_g') {
      const taxGate = evaluateGate('section_37_2_g', workspace);
      if (!taxGate.allowed) {
        return NextResponse.json(
          { error: taxGate.description, code: 'REQUIRES_UDYAM' },
          { status: 403 }
        );
      }
    }

    let invoice: (Invoice & { buyer?: Buyer | null }) | null = null;
    if (client) {
      const { data: row } = await client
        .from('invoices')
        .select('*, buyer:buyers(*)')
        .eq('id', invoiceId)
        .maybeSingle();
      if (row) {
        invoice = {
          ...(row as Invoice & { buyer?: Buyer | null }),
          amount: Number(row.amount),
          paid_amount: Number(row.paid_amount ?? 0),
          credit_days: Number(row.credit_days ?? 30),
          early_discount_pct: Number(row.early_discount_pct ?? 2),
          early_discount_days: Number(row.early_discount_days ?? 10),
          reminder_logs: Array.isArray(row.reminder_logs) ? row.reminder_logs : [],
        };
      }
    }

    if (!invoice) {
      const fallback = getSeededFallbackData();
      invoice = fallback.invoices.find((i) => i.id === invoiceId) ?? null;
    }

    if (!invoice) {
      return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';
    const smartLink = `${appUrl}/i/${invoice.public_token}`;
    const daysSinceIssue = Math.max(
      0,
      Math.floor(
        (Date.now() - new Date(invoice.issue_date).getTime()) / 86400000
      )
    );

    const pricing = calculateDynamicPrice({
      amount: invoice.amount,
      paidAmount: invoice.paid_amount,
      daysSinceIssue,
      creditDays: invoice.credit_days,
      earlyDiscountPct: invoice.early_discount_pct,
      earlyDiscountDays: invoice.early_discount_days,
      udyamRegistered: workspace.udyam_registered,
      rbiBankRate: workspace.rbi_bank_rate,
    });

    const taxImpact = calculate37_2_gImpact({
      amount: invoice.amount,
      paidAmount: invoice.paid_amount,
      udyamRegistered: workspace.udyam_registered,
    });

    const buyerName = invoice.buyer?.name ?? 'Valued Partner';
    let subject = '';
    let html = '';
    let note = '';

    if (stage === 'pre_due') {
      subject = `Upcoming Payment & Early-Pay Option — ${invoice.invoice_no} (${workspace.business_name})`;
      note = 'Staged Pre-Due Reminder sent via Resend';
      html = `
        <div style="font-family:system-ui,sans-serif;max-width:600px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="margin:0 0 12px;color:#0f172a;">Payment Reminder: ${invoice.invoice_no}</h2>
          <p style="color:#334155;">Dear ${buyerName},</p>
          <p style="color:#334155;">Your invoice <strong>${invoice.invoice_no}</strong> for <strong>${formatINR(pricing.principal)}</strong> is due on <strong>${invoice.due_date}</strong>.</p>
          <p style="color:#059669;font-weight:600;">Pay via Smart Invoice Link today (${formatINR(pricing.payable)} payable):</p>
          <p><a href="${smartLink}" style="display:inline-block;padding:12px 20px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Open Smart Invoice & Pay Now</a></p>
          <p style="color:#64748b;font-size:12px;">Issued by ${workspace.business_name} ${workspace.udyam_number ? `(${workspace.udyam_number})` : ''}</p>
        </div>
      `;
    } else if (stage === 'due_smart_link') {
      subject = `Due Today: Smart Settlement Link for ${invoice.invoice_no} — ${formatINR(pricing.payable)}`;
      note = 'Due-date Smart Link + AutoPay notice sent via Resend';
      html = `
        <div style="font-family:system-ui,sans-serif;max-width:600px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="margin:0 0 12px;color:#0f172a;">Invoice Due: ${invoice.invoice_no}</h2>
          <p style="color:#334155;">Dear ${buyerName},</p>
          <p style="color:#334155;">Please complete payment of <strong>${formatINR(pricing.payable)}</strong> or lock an eNACH / UPI AutoPay mandate using your verified Smart Invoice Link:</p>
          <p><a href="${smartLink}" style="display:inline-block;padding:12px 20px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Settle ${invoice.invoice_no} via UPI</a></p>
          <p style="color:#64748b;font-size:12px;">${workspace.business_name} • Powered by DuesFlow</p>
        </div>
      `;
    } else {
      subject = `URGENT CA Compliance Alert: Sec 37(2)(g) Tax Disallowance on Overdue ${invoice.invoice_no}`;
      note = 'Section 37(2)(g) CA Compliance Escalation sent via Resend';
      html = `
        <div style="font-family:system-ui,sans-serif;max-width:600px;margin:auto;padding:24px;border:1px solid #fecaca;border-radius:12px;background:#fffafa;">
          <h2 style="margin:0 0 12px;color:#b91c1c;">Statutory Overdue &amp; Section 37(2)(g) Tax Alert</h2>
          <p style="color:#334155;">Dear ${buyerName} / Finance &amp; Tax Team,</p>
          <p style="color:#334155;">Invoice <strong>${invoice.invoice_no}</strong> from Udyam-registered MSME <strong>${workspace.business_name}</strong> (${workspace.udyam_number ?? 'Udyam Verified'}) is overdue.</p>
          <ul style="color:#1e293b;line-height:1.7;">
            <li><strong>Overdue Principal:</strong> ${formatINR(pricing.principal)}</li>
            <li><strong>MSMED Sec 16 Compound Interest (3x RBI @ ${pricing.annualStatutoryRatePct.toFixed(2)}% p.a.):</strong> ${formatINR(pricing.statutoryInterest)}</li>
            <li><strong>Total Statutory Payable:</strong> ${formatINR(pricing.payable)}</li>
            <li><strong>Section 37(2)(g) Disallowed Expense:</strong> ${formatINR(taxImpact.disallowedExpense)} (Estimated 30% Tax Hit: <strong>${formatINR(taxImpact.estimatedBuyerTaxHit)}</strong>)</li>
          </ul>
          <p style="color:#334155;">Note: Statutory MSMED interest is strictly non-deductible under the Income Tax Act. Settle immediately to restore tax deductibility:</p>
          <p><a href="${smartLink}" style="display:inline-block;padding:12px 20px;background:#dc2626;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Settle Overdue Invoice Immediately</a></p>
        </div>
      `;
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail =
      process.env.RESEND_FROM_EMAIL?.trim() || 'onboarding@resend.dev';
    const sandboxFallbackEmail = process.env.RESEND_TEST_TO_EMAIL?.trim();

    let emailSent = false;
    let deliveredTo = recipientEmail;
    let providerMessageId: string | null = null;
    let providerWarning: string | null = null;

    if (resendKey && !resendKey.includes('your_resend_api_key')) {
      try {
        const resend = new Resend(resendKey);
        const sendResult = await resend.emails.send({
          from: fromEmail,
          to: recipientEmail,
          subject,
          html,
        });
        if (sendResult.error) {
          if (
            sandboxFallbackEmail &&
            sandboxFallbackEmail !== recipientEmail
          ) {
            const retryResult = await resend.emails.send({
              from: fromEmail,
              to: sandboxFallbackEmail,
              subject: `[Sandbox Demo for ${recipientEmail}] ${subject}`,
              html,
            });
            if (!retryResult.error) {
              emailSent = true;
              deliveredTo = sandboxFallbackEmail;
              providerMessageId = retryResult.data?.id ?? null;
              providerWarning = `Resend sandbox delivered to verified inbox ${sandboxFallbackEmail}`;
            } else {
              providerWarning = retryResult.error.message;
            }
          } else {
            providerWarning = sendResult.error.message;
          }
        } else {
          emailSent = true;
          providerMessageId = sendResult.data?.id ?? null;
        }
      } catch (err) {
        providerWarning =
          err instanceof Error ? err.message : 'Resend delivery failed.';
      }
    } else {
      providerWarning =
        'RESEND_API_KEY not configured — reminder logged in audit trail.';
    }

    const newLog: ReminderLog = {
      stage,
      channel: 'email',
      sent_at: new Date().toISOString(),
      recipient: deliveredTo,
      note: emailSent
        ? providerWarning
          ? `${note} (${providerWarning})`
          : note
        : `${note} (${providerWarning ?? 'simulated'})`,
    };

    const nextLogs = [...(invoice.reminder_logs ?? []), newLog];

    if (client) {
      await client
        .from('invoices')
        .update({ reminder_logs: nextLogs })
        .eq('id', invoice.id);
    }

    return NextResponse.json({
      ok: true,
      emailSent,
      providerMessageId,
      providerWarning,
      log: newLog,
      reminder_logs: nextLogs,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to send reminder.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
