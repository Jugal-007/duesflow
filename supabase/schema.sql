-- DuesFlow Database Schema (Supabase Postgres)
-- Hackathon MVP: RLS disabled for frictionless demo workspace

-- 1. Single Demo Workspace
create table if not exists workspace_settings (
  id uuid primary key default gen_random_uuid(),
  business_name text not null default 'Baroda Furniture Works',
  plan text not null default 'pro' check (plan in ('free', 'pro')),
  udyam_registered boolean not null default true,
  udyam_number text default 'UDYAM-GJ-24-0018492',
  current_cash_balance numeric not null default 60000,
  rbi_bank_rate numeric not null default 6.25
);

-- 2. Customers & Payment Behavior Profile
create table if not exists buyers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  gstin text,
  avg_delay_days integer not null default 0,
  on_time_rate numeric not null default 100,
  dispute_count integer not null default 0,
  created_at timestamptz default now()
);

-- 3. Invoices + Embedded Vault & Reminder Logs
create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid references buyers(id) on delete cascade,
  invoice_no text not null,
  amount numeric not null,
  paid_amount numeric not null default 0,
  issue_date date not null,
  credit_days integer not null default 30 check (credit_days between 1 and 45),
  due_date date not null,
  status text not null default 'pending' check (status in ('paid', 'partially_paid', 'pending', 'overdue')),
  public_token text unique not null,
  early_discount_pct numeric not null default 2.0,
  early_discount_days integer not null default 10,
  mandate_status text not null default 'none' check (mandate_status in ('none', 'active', 'executed')),
  documents jsonb not null default '[]'::jsonb,
  reminder_logs jsonb not null default '[]'::jsonb,
  created_at timestamptz default now()
);

-- 4. Cryptographic Delivery Proofs
create table if not exists delivery_handshakes (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid unique references invoices(id) on delete cascade,
  photo_url text not null,
  signature_data_url text not null,
  gps_coords text,
  verified_email text not null,
  sha256_hash text not null,
  verified_at timestamptz default now()
);

-- 5. Scheduled Business Expenses
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  amount numeric not null,
  due_date date not null
);

-- Optional: Create public 'vault' storage bucket for delivery photos & documents
insert into storage.buckets (id, name, public)
values ('vault', 'vault', true)
on conflict (id) do nothing;

-- Permissive storage policies for Hackathon MVP 'vault' bucket
drop policy if exists "vault_public_read" on storage.objects;
create policy "vault_public_read"
  on storage.objects for select
  using (bucket_id = 'vault');

drop policy if exists "vault_public_insert" on storage.objects;
create policy "vault_public_insert"
  on storage.objects for insert
  with check (bucket_id = 'vault');

drop policy if exists "vault_public_update" on storage.objects;
create policy "vault_public_update"
  on storage.objects for update
  using (bucket_id = 'vault');

drop policy if exists "vault_public_delete" on storage.objects;
create policy "vault_public_delete"
  on storage.objects for delete
  using (bucket_id = 'vault');

-- Hackathon MVP: Disable RLS & grant table/sequence access to anon and authenticated roles
alter table if exists workspace_settings disable row level security;
alter table if exists buyers disable row level security;
alter table if exists invoices disable row level security;
alter table if exists delivery_handshakes disable row level security;
alter table if exists expenses disable row level security;

grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
