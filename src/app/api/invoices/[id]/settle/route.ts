import { NextRequest, NextResponse } from 'next/server';
import { calculateDynamicPrice } from '@/lib/finance';
import { evaluateGate } from '@/lib/gates';
import { DEFAULT_WORKSPACE, getSupabase } from '@/lib/supabase';
import type { Buyer, Invoice, PlanTier, WorkspaceSettings } from '@/types/database';

interface SettleBody {
  action: 'pay_upi' | 'lock_mandate';
  daysSinceIssue?: number;
  plan?: PlanTier;
  udyamRegistered?: boolean;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as Partial<SettleBody>;
    const action = body.action;

    if (action !== 'pay_upi' && action !== 'lock_mandate') {
      return NextResponse.json(
        { error: "Invalid action. Expected 'pay_upi' or 'lock_mandate'." },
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

    const gate = evaluateGate('smart_invoice_settlement', workspace);
    if (!gate.allowed) {
      return NextResponse.json(
        {
          error: gate.description,
          code: 'UPGRADE_PRO',
        },
        { status: 403 }
      );
    }

    let invoiceRow: Record<string, unknown> | null = null;
    if (client) {
      const { data, error } = await client
        .from('invoices')
        .select('*, buyer:buyers(*)')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        invoiceRow = data as Record<string, unknown>;
      }
    }

    if (!client || !invoiceRow) {
      return NextResponse.json({
        ok: true,
        demoFallback: true,
        invoiceId: id,
        action,
        status: action === 'pay_upi' ? 'paid' : 'pending',
        mandate_status: action === 'lock_mandate' ? 'active' : 'executed',
      });
    }

    const invoice = invoiceRow as unknown as Invoice & { buyer?: Buyer | null };

    if (action === 'lock_mandate') {
      const { data: updatedInvoice, error: updateErr } = await client
        .from('invoices')
        .update({ mandate_status: 'active' })
        .eq('id', id)
        .select('*')
        .single();

      if (updateErr || !updatedInvoice) {
        return NextResponse.json(
          { error: updateErr?.message ?? 'Failed to activate auto-debit mandate.' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        action,
        invoice: updatedInvoice as Invoice,
        scheduledDebitDate: invoice.due_date,
      });
    }

    // action === 'pay_upi'
    const issueTime = new Date(invoice.issue_date).getTime();
    const actualDaysSinceIssue = Math.max(
      0,
      Math.floor((Date.now() - issueTime) / (1000 * 60 * 60 * 24))
    );
    const effectiveDays =
      typeof body.daysSinceIssue === 'number' && Number.isFinite(body.daysSinceIssue)
        ? Math.max(0, body.daysSinceIssue)
        : actualDaysSinceIssue;

    const pricing = calculateDynamicPrice({
      amount: Number(invoice.amount),
      paidAmount: Number(invoice.paid_amount ?? 0),
      daysSinceIssue: effectiveDays,
      creditDays: Number(invoice.credit_days),
      earlyDiscountPct: Number(invoice.early_discount_pct ?? 2),
      earlyDiscountDays: Number(invoice.early_discount_days ?? 10),
      udyamRegistered: workspace.udyam_registered,
      rbiBankRate: workspace.rbi_bank_rate,
    });

    const nextMandateStatus =
      invoice.mandate_status === 'active' ? 'executed' : invoice.mandate_status;

    const { data: paidInvoice, error: payErr } = await client
      .from('invoices')
      .update({
        status: 'paid',
        paid_amount: Number(invoice.amount),
        mandate_status: nextMandateStatus,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (payErr || !paidInvoice) {
      return NextResponse.json(
        { error: payErr?.message ?? 'Failed to settle invoice.' },
        { status: 500 }
      );
    }

    // Recalculate buyer payment profile stats
    let updatedBuyer: Buyer | null = null;
    if (invoice.buyer_id) {
      const { data: buyerInvoices } = await client
        .from('invoices')
        .select('id, status, credit_days, due_date')
        .eq('buyer_id', invoice.buyer_id);

      const delayOffset = effectiveDays - Number(invoice.credit_days);
      const existingBuyer = invoice.buyer;
      const paidCount = (buyerInvoices ?? []).filter(
        (row) => row.status === 'paid'
      ).length;

      const prevAvgDelay = existingBuyer?.avg_delay_days ?? 0;
      const prevOnTimeRate = Number(existingBuyer?.on_time_rate ?? 100);
      const wasOnTime = delayOffset <= 0 ? 100 : 0;

      const weight = Math.max(1, paidCount);
      const nextAvgDelay = Math.round(
        (prevAvgDelay * (weight - 1) + delayOffset) / weight
      );
      const nextOnTimeRate = Math.max(
        0,
        Math.min(
          100,
          Math.round((prevOnTimeRate * (weight - 1) + wasOnTime) / weight)
        )
      );

      const { data: buyerRow } = await client
        .from('buyers')
        .update({
          avg_delay_days: nextAvgDelay,
          on_time_rate: nextOnTimeRate,
        })
        .eq('id', invoice.buyer_id)
        .select('*')
        .maybeSingle();

      if (buyerRow) {
        updatedBuyer = buyerRow as Buyer;
      }
    }

    return NextResponse.json({
      ok: true,
      action,
      settledAmount: pricing.payable,
      pricingMode: pricing.mode,
      invoice: paidInvoice as Invoice,
      buyer: updatedBuyer,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unexpected invoice settlement error.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
