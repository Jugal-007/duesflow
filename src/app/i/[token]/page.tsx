import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getSupabase } from '@/lib/supabase';
import type { Buyer, DeliveryHandshake, Invoice } from '@/types/database';
import { SmartInvoiceClient } from './SmartInvoiceClient';

function computeDaysSince(issueDate: string): number {
  const issueMs = new Date(issueDate).getTime();
  return Math.max(0, Math.floor((Date.now() - issueMs) / 86400000));
}

function isoOffsetDate(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

function getDemoTokenRecord(token: string): {
  invoice: Invoice;
  buyer: Buyer;
  handshake: DeliveryHandshake | null;
} | null {
  const demoRecords: Record<
    string,
    { invoice: Invoice; buyer: Buyer; handshake: DeliveryHandshake | null }
  > = {
    'tok-inv-2026-101-abc': {
      buyer: {
        id: '10000000-0000-0000-0000-000000000001',
        name: 'ABC Traders',
        email: 'accounts@abctraders.in',
        phone: '+919825011223',
        gstin: '24AABCA1234F1Z5',
        avg_delay_days: 15,
        on_time_rate: 45,
        dispute_count: 1,
        created_at: new Date().toISOString(),
      },
      invoice: {
        id: '20000000-0000-0000-0000-000000000101',
        buyer_id: '10000000-0000-0000-0000-000000000001',
        invoice_no: 'INV-2026-101',
        amount: 50000,
        paid_amount: 0,
        issue_date: isoOffsetDate(-20),
        credit_days: 30,
        due_date: isoOffsetDate(10),
        status: 'pending',
        public_token: 'tok-inv-2026-101-abc',
        early_discount_pct: 2,
        early_discount_days: 10,
        mandate_status: 'none',
        documents: [],
        reminder_logs: [],
        created_at: new Date().toISOString(),
      },
      handshake: null,
    },
    'tok-inv-2026-102-apex': {
      buyer: {
        id: '10000000-0000-0000-0000-000000000003',
        name: 'Apex Hospitality Pvt Ltd',
        email: 'payables@apexhospitality.in',
        phone: '+919825077889',
        gstin: '27AABCA9012M1Z8',
        avg_delay_days: 28,
        on_time_rate: 20,
        dispute_count: 2,
        created_at: new Date().toISOString(),
      },
      invoice: {
        id: '20000000-0000-0000-0000-000000000102',
        buyer_id: '10000000-0000-0000-0000-000000000003',
        invoice_no: 'INV-2026-102',
        amount: 75000,
        paid_amount: 0,
        issue_date: isoOffsetDate(-42),
        credit_days: 30,
        due_date: isoOffsetDate(-12),
        status: 'overdue',
        public_token: 'tok-inv-2026-102-apex',
        early_discount_pct: 2,
        early_discount_days: 10,
        mandate_status: 'none',
        documents: [],
        reminder_logs: [],
        created_at: new Date().toISOString(),
      },
      handshake: {
        id: '30000000-0000-0000-0000-000000000102',
        invoice_id: '20000000-0000-0000-0000-000000000102',
        photo_url:
          'https://placehold.co/800x500/0f172a/10b981?text=Verified+Delivery+Challan+%23102',
        signature_data_url:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80" viewBox="0 0 240 80"><path d="M20 55 C 45 20, 75 65, 110 35 C 140 15, 175 60, 215 30" stroke="%2310b981" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
        gps_coords: '22.2587,73.1812',
        verified_email: 'payables@apexhospitality.in',
        sha256_hash:
          'a8f5f167f44f4964e6c998dee827110c84a7b2e19c5d3a7f6c9e0b1d2f4a8c3e',
        verified_at: new Date(Date.now() - 41 * 86400000).toISOString(),
      },
    },
    'tok-inv-2026-103-narmada': {
      buyer: {
        id: '10000000-0000-0000-0000-000000000004',
        name: 'Narmada Office Solutions',
        email: 'billing@narmadaoffice.in',
        phone: '+919825099001',
        gstin: '24AAACN3456P1Z4',
        avg_delay_days: 5,
        on_time_rate: 80,
        dispute_count: 0,
        created_at: new Date().toISOString(),
      },
      invoice: {
        id: '20000000-0000-0000-0000-000000000103',
        buyer_id: '10000000-0000-0000-0000-000000000004',
        invoice_no: 'INV-2026-103',
        amount: 45000,
        paid_amount: 0,
        issue_date: isoOffsetDate(-3),
        credit_days: 30,
        due_date: isoOffsetDate(27),
        status: 'pending',
        public_token: 'tok-inv-2026-103-narmada',
        early_discount_pct: 2,
        early_discount_days: 10,
        mandate_status: 'none',
        documents: [],
        reminder_logs: [],
        created_at: new Date().toISOString(),
      },
      handshake: null,
    },
    'tok-inv-2026-104-rk': {
      buyer: {
        id: '10000000-0000-0000-0000-000000000002',
        name: 'RK Interiors',
        email: 'finance@rkinteriors.co.in',
        phone: '+919825044556',
        gstin: '24AADCR5678K1Z2',
        avg_delay_days: -2,
        on_time_rate: 98,
        dispute_count: 0,
        created_at: new Date().toISOString(),
      },
      invoice: {
        id: '20000000-0000-0000-0000-000000000104',
        buyer_id: '10000000-0000-0000-0000-000000000002',
        invoice_no: 'INV-2026-104',
        amount: 85000,
        paid_amount: 85000,
        issue_date: isoOffsetDate(-35),
        credit_days: 30,
        due_date: isoOffsetDate(-5),
        status: 'paid',
        public_token: 'tok-inv-2026-104-rk',
        early_discount_pct: 2,
        early_discount_days: 10,
        mandate_status: 'executed',
        documents: [],
        reminder_logs: [],
        created_at: new Date().toISOString(),
      },
      handshake: null,
    },
  };

  return demoRecords[token] ?? null;
}

async function SmartInvoiceContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;
  const client = getSupabase();

  let invoice: Invoice | null = null;
  let buyer: Buyer | null = null;
  let handshake: DeliveryHandshake | null = null;
  let isDemoFallback = false;

  if (client) {
    const { data: invoiceRow } = await client
      .from('invoices')
      .select('*, buyer:buyers(*)')
      .eq('public_token', token)
      .maybeSingle();

    if (invoiceRow) {
      const { buyer: buyerRow, ...rest } = invoiceRow as Invoice & {
        buyer?: Buyer | null;
      };
      invoice = {
        ...rest,
        amount: Number(rest.amount),
        paid_amount: Number(rest.paid_amount ?? 0),
        credit_days: Number(rest.credit_days),
        early_discount_pct: Number(rest.early_discount_pct ?? 2),
        early_discount_days: Number(rest.early_discount_days ?? 10),
        documents: Array.isArray(rest.documents) ? rest.documents : [],
        reminder_logs: Array.isArray(rest.reminder_logs) ? rest.reminder_logs : [],
      };
      buyer = buyerRow ?? null;

      const { data: hsRow } = await client
        .from('delivery_handshakes')
        .select('*')
        .eq('invoice_id', invoice.id)
        .maybeSingle();

      if (hsRow) {
        handshake = hsRow as DeliveryHandshake;
      }
    }
  }

  if (!invoice) {
    const fallback = getDemoTokenRecord(token);
    if (!fallback) {
      notFound();
    }
    invoice = fallback.invoice;
    buyer = fallback.buyer;
    handshake = fallback.handshake;
    isDemoFallback = true;
  }

  const actualDaysSinceIssue = computeDaysSince(invoice.issue_date);

  return (
    <SmartInvoiceClient
      initialInvoice={invoice}
      initialBuyer={buyer}
      initialHandshake={handshake}
      initialDaysSinceIssue={actualDaysSinceIssue}
      isDemoFallback={isDemoFallback}
    />
  );
}

export default function SmartInvoicePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl space-y-4 py-4">
          <div className="skeleton-shimmer h-14 rounded-xl bg-white ring-1 ring-slate-200" />
          <div className="skeleton-shimmer h-80 rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
      }
    >
      <SmartInvoiceContent params={params} />
    </Suspense>
  );
}
