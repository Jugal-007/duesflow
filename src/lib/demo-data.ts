import { connection } from 'next/server';
import { DEFAULT_WORKSPACE, getSupabase } from '@/lib/supabase';
import type {
  Buyer,
  DeliveryHandshake,
  Expense,
  Invoice,
  InvoiceWithRelations,
  WorkspaceSettings,
} from '@/types/database';

function isoOffsetDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export function getSeededFallbackData(): {
  workspace: WorkspaceSettings;
  buyers: Buyer[];
  invoices: InvoiceWithRelations[];
  expenses: Expense[];
} {
  const buyers: Buyer[] = [
    {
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
    {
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
    {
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
    {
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
  ];

  const handshake102: DeliveryHandshake = {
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
  };

  const invoices: InvoiceWithRelations[] = [
    {
      id: '20000000-0000-0000-0000-000000000101',
      buyer_id: buyers[0].id,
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
      documents: [
        {
          name: 'PO-ABC-8841.pdf',
          type: 'purchase_order',
          url: 'https://placehold.co/600x400/0f172a/94a3b8?text=PO-ABC-8841',
          uploaded_at: new Date(Date.now() - 20 * 86400000).toISOString(),
        },
      ],
      reminder_logs: [
        {
          stage: 'pre_due',
          channel: 'email',
          sent_at: new Date(Date.now() - 3 * 86400000).toISOString(),
          recipient: 'accounts@abctraders.in',
          note: 'Friendly 10-day pre-due reminder',
        },
      ],
      created_at: new Date().toISOString(),
      buyer: buyers[0],
      delivery_handshake: null,
    },
    {
      id: '20000000-0000-0000-0000-000000000102',
      buyer_id: buyers[2].id,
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
      documents: [
        {
          name: 'Challan-APEX-309.pdf',
          type: 'challan',
          url: 'https://placehold.co/600x400/0f172a/94a3b8?text=Challan-APEX-309',
          uploaded_at: new Date(Date.now() - 41 * 86400000).toISOString(),
        },
      ],
      reminder_logs: [
        {
          stage: 'due_smart_link',
          channel: 'email',
          sent_at: new Date(Date.now() - 12 * 86400000).toISOString(),
          recipient: 'payables@apexhospitality.in',
          note: 'Due-date Smart Link dispatched',
        },
        {
          stage: 'overdue_37_2_g',
          channel: 'email',
          sent_at: new Date(Date.now() - 2 * 86400000).toISOString(),
          recipient: 'payables@apexhospitality.in',
          note: 'Section 37(2)(g) Tax Disallowance Notice issued',
        },
      ],
      created_at: new Date().toISOString(),
      buyer: buyers[2],
      delivery_handshake: handshake102,
    },
    {
      id: '20000000-0000-0000-0000-000000000103',
      buyer_id: buyers[3].id,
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
      buyer: buyers[3],
      delivery_handshake: null,
    },
    {
      id: '20000000-0000-0000-0000-000000000104',
      buyer_id: buyers[1].id,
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
      documents: [
        {
          name: 'Payment-Receipt-RK.pdf',
          type: 'receipt',
          url: 'https://placehold.co/600x400/0f172a/10b981?text=Receipt-RK',
          uploaded_at: new Date(Date.now() - 5 * 86400000).toISOString(),
        },
      ],
      reminder_logs: [],
      created_at: new Date().toISOString(),
      buyer: buyers[1],
      delivery_handshake: null,
    },
  ];

  const expenses: Expense[] = [
    {
      id: '40000000-0000-0000-0000-000000000001',
      title: 'Worker Salaries & Wages',
      category: 'Payroll',
      amount: 65000,
      due_date: isoOffsetDate(14),
    },
    {
      id: '40000000-0000-0000-0000-000000000002',
      title: 'Workshop Rent (Makarpura GIDC)',
      category: 'Facility',
      amount: 25000,
      due_date: isoOffsetDate(14),
    },
    {
      id: '40000000-0000-0000-0000-000000000003',
      title: 'Electricity & Timber Restock',
      category: 'Operations',
      amount: 10000,
      due_date: isoOffsetDate(16),
    },
  ];

  return {
    workspace: DEFAULT_WORKSPACE,
    buyers,
    invoices,
    expenses,
  };
}

export function normalizeInvoiceRow(
  row: Record<string, unknown>,
  handshakeMap?: Map<string, DeliveryHandshake>
): InvoiceWithRelations {
  const buyerRaw = row.buyer as Buyer | null | undefined;
  const id = String(row.id);

  return {
    id,
    buyer_id: String(row.buyer_id ?? ''),
    invoice_no: String(row.invoice_no ?? ''),
    amount: Number(row.amount ?? 0),
    paid_amount: Number(row.paid_amount ?? 0),
    issue_date: String(row.issue_date ?? ''),
    credit_days: Number(row.credit_days ?? 30),
    due_date: String(row.due_date ?? ''),
    status: (row.status as Invoice['status']) ?? 'pending',
    public_token: String(row.public_token ?? ''),
    early_discount_pct: Number(row.early_discount_pct ?? 2),
    early_discount_days: Number(row.early_discount_days ?? 10),
    mandate_status: (row.mandate_status as Invoice['mandate_status']) ?? 'none',
    documents: Array.isArray(row.documents) ? row.documents : [],
    reminder_logs: Array.isArray(row.reminder_logs) ? row.reminder_logs : [],
    created_at: String(row.created_at ?? new Date().toISOString()),
    buyer: buyerRaw
      ? {
          ...buyerRaw,
          avg_delay_days: Number(buyerRaw.avg_delay_days ?? 0),
          on_time_rate: Number(buyerRaw.on_time_rate ?? 100),
          dispute_count: Number(buyerRaw.dispute_count ?? 0),
        }
      : null,
    delivery_handshake: handshakeMap?.get(id) ?? null,
  };
}

export async function fetchDashboardBundle(): Promise<{
  workspace: WorkspaceSettings;
  buyers: Buyer[];
  invoices: InvoiceWithRelations[];
  expenses: Expense[];
  isFallback: boolean;
}> {
  await connection();
  const fallback = getSeededFallbackData();
  const client = getSupabase();

  if (!client) {
    return { ...fallback, isFallback: true };
  }

  try {
    const [wsRes, buyersRes, invoicesRes, handshakesRes, expensesRes] =
      await Promise.all([
        client.from('workspace_settings').select('*').limit(1).maybeSingle(),
        client.from('buyers').select('*').order('name', { ascending: true }),
        client
          .from('invoices')
          .select('*, buyer:buyers(*)')
          .order('created_at', { ascending: false }),
        client.from('delivery_handshakes').select('*'),
        client.from('expenses').select('*').order('due_date', { ascending: true }),
      ]);

    const hasError =
      wsRes.error ||
      buyersRes.error ||
      invoicesRes.error ||
      handshakesRes.error ||
      expensesRes.error;

    if (hasError || !invoicesRes.data || invoicesRes.data.length === 0) {
      return { ...fallback, isFallback: true };
    }

    const handshakeMap = new Map<string, DeliveryHandshake>();
    for (const hs of (handshakesRes.data ?? []) as DeliveryHandshake[]) {
      handshakeMap.set(hs.invoice_id, hs);
    }

    const workspace: WorkspaceSettings = wsRes.data
      ? {
          id: wsRes.data.id,
          business_name: wsRes.data.business_name,
          plan: wsRes.data.plan === 'free' ? 'free' : 'pro',
          udyam_registered: Boolean(wsRes.data.udyam_registered),
          udyam_number: wsRes.data.udyam_number ?? null,
          current_cash_balance: Number(wsRes.data.current_cash_balance ?? 60000),
          rbi_bank_rate: Number(wsRes.data.rbi_bank_rate ?? 6.25),
        }
      : fallback.workspace;

    const buyers = ((buyersRes.data ?? []) as Buyer[]).map((b) => ({
      ...b,
      avg_delay_days: Number(b.avg_delay_days ?? 0),
      on_time_rate: Number(b.on_time_rate ?? 100),
      dispute_count: Number(b.dispute_count ?? 0),
    }));

    const invoices = (invoicesRes.data as Record<string, unknown>[]).map((row) =>
      normalizeInvoiceRow(row, handshakeMap)
    );

    const expenses = ((expensesRes.data ?? []) as Expense[]).map((e) => ({
      ...e,
      amount: Number(e.amount ?? 0),
    }));

    return {
      workspace,
      buyers,
      invoices,
      expenses,
      isFallback: false,
    };
  } catch {
    return { ...fallback, isFallback: true };
  }
}
