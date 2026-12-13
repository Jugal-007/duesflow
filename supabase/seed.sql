-- DuesFlow Seed Data: Baroda Furniture Works (Vadodara, Gujarat)
-- Relative dates ensure live cash-crunch, overdue 37(2)(g), and early-pay scenarios work on any demo day.

-- 1. Single Demo Workspace
insert into workspace_settings (
  id,
  business_name,
  plan,
  udyam_registered,
  udyam_number,
  current_cash_balance,
  rbi_bank_rate
) values (
  '00000000-0000-0000-0000-000000000001',
  'Baroda Furniture Works',
  'pro',
  true,
  'UDYAM-GJ-24-0018492',
  60000,
  6.25
) on conflict (id) do nothing;

-- 2. 4 Realistic Indian B2B Buyers
insert into buyers (id, name, email, phone, gstin, avg_delay_days, on_time_rate, dispute_count) values
  (
    '10000000-0000-0000-0000-000000000001',
    'ABC Traders',
    'accounts@abctraders.in',
    '+919825011223',
    '24AABCA1234F1Z5',
    15,
    45,
    1
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    'RK Interiors',
    'finance@rkinteriors.co.in',
    '+919825044556',
    '24AADCR5678K1Z2',
    -2,
    98,
    0
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    'Apex Hospitality Pvt Ltd',
    'payables@apexhospitality.in',
    '+919825077889',
    '27AABCA9012M1Z8',
    28,
    20,
    2
  ),
  (
    '10000000-0000-0000-0000-000000000004',
    'Narmada Office Solutions',
    'billing@narmadaoffice.in',
    '+919825099001',
    '24AAACN3456P1Z4',
    5,
    80,
    0
  )
on conflict (id) do nothing;

-- 3. Active & Historical Invoices
insert into invoices (
  id,
  buyer_id,
  invoice_no,
  amount,
  paid_amount,
  issue_date,
  credit_days,
  due_date,
  status,
  public_token,
  early_discount_pct,
  early_discount_days,
  mandate_status,
  documents,
  reminder_logs
) values
  -- INV-2026-101: ABC Traders (due in 10 days, +15d avg delay => Day 25 arrival, causes Day 14 payroll crunch)
  (
    '20000000-0000-0000-0000-000000000101',
    '10000000-0000-0000-0000-000000000001',
    'INV-2026-101',
    50000,
    0,
    (current_date - interval '20 days')::date,
    30,
    (current_date + interval '10 days')::date,
    'pending',
    'tok-inv-2026-101-abc',
    2.0,
    10,
    'none',
    '[{"name":"PO-ABC-8841.pdf","type":"purchase_order","url":"https://placehold.co/600x400?text=PO-ABC-8841","uploaded_at":"2026-03-01T10:00:00Z"}]'::jsonb,
    '[{"stage":"pre_due","channel":"email","sent_at":"2026-03-10T09:30:00Z","recipient":"accounts@abctraders.in","note":"Friendly 10-day pre-due reminder"}]'::jsonb
  ),
  -- INV-2026-102: Apex Hospitality (12 days overdue, verified handshake -> Section 37(2)(g) & Samadhaan ready)
  (
    '20000000-0000-0000-0000-000000000102',
    '10000000-0000-0000-0000-000000000003',
    'INV-2026-102',
    75000,
    0,
    (current_date - interval '42 days')::date,
    30,
    (current_date - interval '12 days')::date,
    'overdue',
    'tok-inv-2026-102-apex',
    2.0,
    10,
    'none',
    '[{"name":"Challan-APEX-309.pdf","type":"challan","url":"https://placehold.co/600x400?text=Challan-APEX-309","uploaded_at":"2026-02-05T14:20:00Z"}]'::jsonb,
    '[{"stage":"due_smart_link","channel":"email","sent_at":"2026-03-05T10:00:00Z","recipient":"payables@apexhospitality.in","note":"Due-date Smart Link dispatched"},{"stage":"overdue_37_2_g","channel":"email","sent_at":"2026-03-12T11:15:00Z","recipient":"payables@apexhospitality.in","note":"Section 37(2)(g) Tax Disallowance Notice issued"}]'::jsonb
  ),
  -- INV-2026-103: Narmada Office Solutions (issued 3 days ago, awaiting QR Delivery Handshake + Day 5 Early-Pay)
  (
    '20000000-0000-0000-0000-000000000103',
    '10000000-0000-0000-0000-000000000004',
    'INV-2026-103',
    45000,
    0,
    (current_date - interval '3 days')::date,
    30,
    (current_date + interval '27 days')::date,
    'pending',
    'tok-inv-2026-103-narmada',
    2.0,
    10,
    'none',
    '[]'::jsonb,
    '[]'::jsonb
  ),
  -- INV-2026-104: RK Interiors (paid on time)
  (
    '20000000-0000-0000-0000-000000000104',
    '10000000-0000-0000-0000-000000000002',
    'INV-2026-104',
    85000,
    85000,
    (current_date - interval '35 days')::date,
    30,
    (current_date - interval '5 days')::date,
    'paid',
    'tok-inv-2026-104-rk',
    2.0,
    10,
    'executed',
    '[{"name":"Payment-Receipt-RK.pdf","type":"receipt","url":"https://placehold.co/600x400?text=Receipt-RK","uploaded_at":"2026-03-08T16:00:00Z"}]'::jsonb,
    '[]'::jsonb
  )
on conflict (id) do nothing;

-- 4. Verified SHA-256 Delivery Handshake for INV-2026-102 (Apex Hospitality)
insert into delivery_handshakes (
  id,
  invoice_id,
  photo_url,
  signature_data_url,
  gps_coords,
  verified_email,
  sha256_hash,
  verified_at
) values (
  '30000000-0000-0000-0000-000000000102',
  '20000000-0000-0000-0000-000000000102',
  'https://placehold.co/800x500/0f172a/10b981?text=Verified+Delivery+Challan+%23102',
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80" viewBox="0 0 240 80"><path d="M20 55 C 45 20, 75 65, 110 35 C 140 15, 175 60, 215 30" stroke="%2310b981" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  '22.2587,73.1812',
  'payables@apexhospitality.in',
  'a8f5f167f44f4964e6c998dee827110c84a7b2e19c5d3a7f6c9e0b1d2f4a8c3e',
  now() - interval '41 days'
) on conflict (invoice_id) do nothing;

-- 5. Upcoming Business Expenses (Total ₹1,00,000 vs ₹60,000 cash => -₹40,000 crunch on Day 14-16)
insert into expenses (id, title, category, amount, due_date) values
  (
    '40000000-0000-0000-0000-000000000001',
    'Worker Salaries & Wages',
    'Payroll',
    65000,
    (current_date + interval '14 days')::date
  ),
  (
    '40000000-0000-0000-0000-000000000002',
    'Workshop Rent (Makarpura GIDC)',
    'Facility',
    25000,
    (current_date + interval '14 days')::date
  ),
  (
    '40000000-0000-0000-0000-000000000003',
    'Electricity & Timber Restock',
    'Operations',
    10000,
    (current_date + interval '16 days')::date
  )
on conflict (id) do nothing;
