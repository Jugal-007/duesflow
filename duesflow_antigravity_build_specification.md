# DuesFlow — Autonomous Build, GitHub & Vercel Deployment Specification

> **Instructions for Antigravity Agent:**  
> Build this complete full-stack Next.js (App Router) MVP end-to-end, verify all routes and builds locally with zero TypeScript/ESLint errors, initialize and push the repository to GitHub, and deploy it live to Vercel. Do not skip any feature listed below. Follow the exact schema, financial formulas, and Freemium gating rules.

---

## 1. Project Overview

* **App Name:** DuesFlow
* **Domain:** Fintech & The Future of Money (Indian MSME B2B Receivables, Programmable Settlement, Cash-Flow Intelligence & Statutory Tax Enforcement)
* **One-Liner:** Turns static Indian MSME invoices into programmable, dispute-proof, self-enforcing financial assets.
* **Demo Persona (Pre-Seeded):** **Baroda Furniture Works** (Udyam-registered Micro/Small manufacturer in Vadodara, Gujarat) with ₹60,000 current bank balance, 4 realistic B2B buyers, active invoices, and upcoming expenses.
* **No Auth Needed:** Skip login/signup screens and Supabase RLS for this hackathon MVP. Hardcode a single workspace row (`workspace_settings`) and provide live demo toggles in the top navigation bar.

---

## 2. Tech Stack & Dependencies

* **Framework:** Next.js 15+ (App Router, TypeScript, Tailwind CSS)
* **Database & File Storage:** Supabase (Postgres + Supabase Storage public bucket named `vault`)
  * *Fallback Resilience:* If Supabase environment variables are not provided during initial scaffolding, include a clean `src/lib/store.ts` fallback or seed script instructions, and prompt the user for `.env.local` keys before final Vercel deployment.
* **AI Invoice Extraction:** Google Gemini API (`@google/genai` using `gemini-2.5-flash`) for reading uploaded GST invoice PDFs/images into structured JSON.
* **Automated Emails:** Resend (`resend` SDK) for sending real staged payment reminders and Section 37(2)(g) CA compliance notices.
* **UI & Visualization:**
  * `lucide-react` (icons)
  * `qrcode.react` (client-side QR code generation for Delivery Handshake & Smart Invoice Link)
  * `recharts` (Delay-Adjusted Cash-Flow Runway Chart with red danger zone)
* **Legal PDF Export:** Native CSS `@media print` via `window.print()` on a dedicated `/invoices/[id]/samadhaan` route.
* **Cryptography:** Node.js built-in `crypto` module (`createHash('sha256')`) for tamper-proof Delivery Handshake hashes.

### Required Environment Variables (`.env.local`)
```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
GEMINI_API_KEY=
RESEND_API_KEY=
RESEND_FROM_EMAIL=onboarding@resend.dev
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 3. Freemium Model & Feature Gating (`src/lib/gates.ts`)

Include two instant demo switches in the top navbar (`PlanSwitcher.tsx`):
1. **`Plan: Starter (Free) | Pro (₹999/mo)`**
2. **`Udyam: Verified | Unregistered`**

### Starter — ₹0 / month (`plan === 'free'`)
* **Unlimited** manual invoice entry & status tracking (`Paid`, `Partially Paid`, `Pending`, `Overdue`) + 15/45-day statutory deadline countdown.
* **Basic Document Vault:** Upload/attach POs, bills, and payment receipts to any invoice.
* **QR Delivery Handshake:** **Capped at 3 free handshakes/month**. On the 4th attempt, show the `UpgradeGate` modal.
* **Manual Payment Reminders:** 1-click basic email (`mailto:`) + free **"Share on WhatsApp"** button (`https://wa.me/...` pre-filled message, ₹0 API cost).
* **Basic Customer Analysis:** Shows a simple **"Avg. Days Late"** badge per buyer.
* **Guided Udyam Onboarding (`/udyam`):** Interactive step-by-step checklist helping unregistered local businesses complete free online Udyam registration.

### Pro — ₹999 / month (`plan === 'pro'`)
* Everything in Starter, **plus**:
* **AI GST PDF Auto-Fill:** Upload a GST invoice PDF/image -> Gemini extracts buyer name, GSTIN, invoice number, amount, and due date automatically.
* **Unlimited QR + Email Delivery Handshakes** with SHA-256 cryptographic proof stored in the Vault.
* **Smart Invoice Web Link (`/i/[token]`):** Programmable Dynamic Early-Pay Discount (2% off Day 1–10), Simulated UPI Pay Now, Simulated eNACH / UPI AutoPay Mandate lock, and automatic 3x RBI statutory compound interest past Day 45.
* **Automated Staged Email Reminders:** Real Resend emails (`Pre-due` -> `Due-date Smart Link` -> `Overdue Section 37(2)(g) Escalation`) + manual `wa.me` share button.
* **Full Buyer Reliability Score (0–100):** Green / Amber / Red risk flags before accepting new credit orders.
* **Delay-Adjusted Cash-Flow Prediction (`/cashflow`):** Plots upcoming expenses (salaries, rent, raw materials) against inflows shifted by each buyer's real historical delay days -> flags red cash-crunch dates 21–30 days early.
* **Section 37(2)(g) Tax-Leverage & 1-Click MSME Samadhaan Packet (`/invoices/[id]/samadhaan`):** Only active when `udyam_registered === true`. Calculates year-end tax-deduction disallowance (formerly Section 43B(h)) + statutory compound interest, emails a CA-ready compliance alert, and exports a print-ready legal evidence bundle.

---

## 4. Database Schema (`supabase/schema.sql`)

Create `supabase/schema.sql` with the following 5 tables (RLS disabled for hackathon speed):

```sql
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
```

### Seed Data (`supabase/seed.sql`)
Pre-seed realistic Indian MSME drama so the app looks alive immediately:
* **Workspace:** `Baroda Furniture Works`, `plan = 'pro'`, `udyam_registered = true`, `current_cash_balance = 60000`, `rbi_bank_rate = 6.25`.
* **4 Buyers:**
  1. **ABC Traders** (`avg_delay_days = 15`, `on_time_rate = 45`, `dispute_count = 1`) — Habitual late payer (Amber/Red).
  2. **RK Interiors** (`avg_delay_days = -2`, `on_time_rate = 98`, `dispute_count = 0`) — Reliable early payer (Green).
  3. **Apex Hospitality Pvt Ltd** (`avg_delay_days = 28`, `on_time_rate = 20`, `dispute_count = 2`) — High-risk defaulter (Red).
  4. **Narmada Office Solutions** (`avg_delay_days = 5`, `on_time_rate = 80`, `dispute_count = 0`) — Freshly dispatched order awaiting QR Delivery Handshake.
* **Invoices:**
  * `INV-2026-101` (ABC Traders, ₹50,000, `pending`, due in 10 days — because ABC averages 15 days late, its delay-adjusted arrival is Day 25, causing a payroll crunch on Day 14!).
  * `INV-2026-102` (Apex Hospitality, ₹75,000, `overdue`, 12 days past due, already has a verified SHA-256 Delivery Handshake -> ready to demo Section 37(2)(g) alert & Samadhaan PDF export).
  * `INV-2026-103` (Narmada Office Solutions, ₹45,000, `pending`, issued 3 days ago, no handshake yet -> ready to demo the live QR Delivery Handshake + Day 5 2% Early-Pay Discount).
  * `INV-2026-104` (RK Interiors, ₹85,000, `paid`, paid on time).
* **Upcoming Expenses:**
  * `Worker Salaries & Wages` — ₹65,000 (due in 14 days)
  * `Workshop Rent (Makarpura GIDC)` — ₹25,000 (due in 14 days)
  * `Electricity & Timber Restock` — ₹10,000 (due in 16 days)
  * *(Total ₹1,00,000 due around Day 14–16 vs. ₹60,000 cash on hand = clear ₹40,000 red cash-crunch warning on the Cash-Flow Chart!)*

---

## 5. Core Financial & Cryptographic Logic (`src/lib/finance.ts` & `src/lib/crypto.ts`)

Implement all calculations as pure, unit-testable TypeScript functions:

1. **Dynamic Pricing & MSMED Statutory Compound Interest:**
   * Input: `amount`, `paidAmount`, `daysSinceIssue`, `creditDays`, `earlyDiscountPct` (default `2`), `earlyDiscountDays` (default `10`), `udyamRegistered`, `rbiBankRate` (default `6.25`).
   * **Early Window (`daysSinceIssue <= earlyDiscountDays`):**
     * `discount = principal * (earlyDiscountPct / 100)`
     * `payable = principal - discount`
     * Mode: `'EARLY_DISCOUNT'`
   * **Standard Window (`daysSinceIssue <= creditDays`):**
     * `payable = principal`
     * Mode: `'STANDARD'`
   * **Overdue Window (`daysSinceIssue > creditDays`):**
     * `overdueDays = daysSinceIssue - creditDays`
     * If `udyamRegistered === true`: Statutory rate = `3 * rbiBankRate` (18.75% p.a.), compounded monthly:
       ```ts
       const monthlyRate = (3 * rbiBankRate) / 100 / 12;
       const totalPayable = principal * Math.pow(1 + monthlyRate, overdueDays / 30);
       const statutoryInterest = totalPayable - principal;
       ```
     * Mode: `'OVERDUE_STATUTORY'` (or `'OVERDUE_STANDARD'` if unregistered).

2. **Section 37(2)(g) Tax-Impact Calculator (formerly Section 43B(h)):**
   * Active only when `udyamRegistered === true`.
   * Disallowed Expense = `amount - paidAmount`.
   * Estimated Buyer Extra Tax Hit (at 30% slab) = `Math.round(disallowedExpense * 0.30)`.
   * Plus note that `statutoryInterest` is strictly non-deductible under the MSMED Act.

3. **Buyer Reliability Score (0–100):**
   ```ts
   const score = Math.max(0, Math.min(100, Math.round(100 - (avgDelayDays * 2.5) - (disputeCount * 15))));
   ```
   * `80–100`: Green (`Reliable`)
   * `50–79`: Amber (`Slow Payer — Require Delivery Handshake`)
   * `0–49`: Red (`High Risk — Demand Early-Pay or AutoPay Mandate`)

4. **Delay-Adjusted Cash-Flow Forecast (30-Day Engine):**
   * Start with `runningBalance = workspace.current_cash_balance`.
   * For each pending/overdue invoice, calculate `expectedArrivalDate = addDays(invoice.due_date, Math.max(0, buyer.avg_delay_days))`.
   * Loop through the next 30 days (`day = 0..29`):
     * Add `amount - paid_amount` of invoices arriving on `day`.
     * Subtract `amount` of expenses due on `day`.
     * Record `{ date, label, balance, isCrunch: balance < 0, events: [...] }`.
   * Return the 30-day series plus the first `crunchAlert` object (`date`, `shortfallAmount`, `culpritInvoice`).

5. **SHA-256 Delivery Proof Hash (`src/lib/crypto.ts`):**
   ```ts
   import crypto from 'crypto';
   export function generateDeliveryHash(payload: {
     invoiceId: string;
     amount: number;
     timestamp: string;
     gpsCoords: string;
     photoUrl: string;
     verifiedEmail: string;
   }): string {
     return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
   }
   ```

---

## 6. Frontend Pages & UX Requirements

Design with a **clean, high-trust Indian Fintech aesthetic** (crisp slate/white surfaces, emerald green for verified/paid, indigo for Pro/programmable actions, amber/red for overdue/cash-crunch warnings, `₹` Indian Rupee formatting via `Intl.NumberFormat('en-IN')`).

1. **Global Navbar (`src/app/layout.tsx` & `PlanSwitcher.tsx`):**
   * Navigation links: `Overview`, `Invoices`, `Cash-Flow`, `Buyers`, `Udyam Guide`.
   * Right side: Live **`Starter (Free) | Pro`** toggle + **`Udyam Verified | Unregistered`** toggle so judges can test Freemium gating and legal eligibility in real time.

2. **Executive Overview (`/`):**
   * 4 KPI cards: `Total Pending`, `Overdue Amount`, `Paid This Month`, `Projected 30-Day Cash Status`.
   * **"Trigger Scheduled Email Cycle" (Pro)** button that evaluates due/overdue invoices and fires a real Resend email.
   * Quick action table of recent invoices with direct links to the Public Smart Invoice Page (`/i/[token]`) and Samadhaan Packet.

3. **Invoices & AI Ingestion (`/invoices` & `/invoices/[id]`):**
   * **Add Invoice Modal:** Manual form (Free) + **"AI Auto-Fill from GST PDF" (Pro)** dropzone calling `/api/ai/parse-invoice`.
   * **Invoice Detail Page (`/invoices/[id]`):**
     * Status badge, 15/45-day statutory countdown, and **QR Code** (`qrcode.react`) pointing to `/i/[token]` with a "Copy Smart Link" button.
     * **Document Vault:** Upload/preview attached POs, invoices, and the verified **SHA-256 Delivery Proof card** (photo, signature, GPS, timestamp, 64-char hash).
     * **Reminders Panel:** Free `mailto:` + `https://wa.me/` manual share button (always available) + Pro **"Send Staged Email Reminder"** & **"Send Section 37(2)(g) CA Compliance Alert"** buttons with live audit log.
     * **1-Click "Export MSME Samadhaan Legal Packet"** button linking to `/invoices/[id]/samadhaan`.

4. **Public Buyer Smart Invoice & Delivery Handshake (`/i/[token]`):**
   * Mobile-first, zero-login page.
   * **Top Demo Bar (subtle badge for hackathon judges):** **`Demo Day Simulator: [ Day 5 (Early) ] [ Day 25 (Standard) ] [ Day 50 (Overdue) ]`** — clicking switches the live calculated price from **2% Early-Pay Discount** -> **Exact Amount** -> **Overdue + 18.75% MSMED Statutory Interest** in real time.
   * **Step 1 — Zero-Dispute Delivery Handshake:** If not yet verified, shows upload/camera input for delivery photo, HTML5 Canvas Signature Pad (`DeliverySignaturePad.tsx`), optional GPS capture (`navigator.geolocation`), and buyer email confirmation -> submits to `/api/handshake/verify` and displays the generated SHA-256 verification badge.
   * **Step 2 — Programmable Settlement (Pro):**
     * **"Pay Now via UPI (Simulated)"** button showing the exact dynamic price -> opens a realistic UPI QR modal -> clicking "Confirm Payment" calls `/api/invoices/[id]/settle` and marks the invoice `paid`.
     * **"Lock 30-Day Credit via eNACH / UPI AutoPay (Simulated)"** button -> activates `mandate_status = 'active'` with a scheduled auto-debit confirmation.

5. **Buyers & Reliability Scores (`/buyers`):**
   * Cards/table showing each buyer's `Avg. Days Late` (Free) and full `Reliability Score (0–100)` + Green/Amber/Red risk recommendation (Pro).

6. **Delay-Adjusted Cash-Flow Forecast (`/cashflow`):** *(Gated behind Pro with `UpgradeGate`)*
   * Recharts `AreaChart` / `ComposedChart` plotting 30-day running balance with a horizontal reference line at `₹0` and red highlight for negative days.
   * Red **Cash-Crunch Warning Banner** explaining *which* late-paying buyer is causing *which* expense shortfall.
   * Editable list of upcoming expenses (add/delete rent, salaries, raw materials) that recalculates the chart live.

7. **Guided Udyam Registration Funnel (`/udyam`):** *(Free tier)*
   * Interactive 5-step checklist (Aadhaar, PAN, GSTIN, NIC Code, Free Portal Filing) with progress bar and a "Simulate Udyam Verification" button that flips the workspace to `udyam_registered = true`.

8. **Print-Ready MSME Samadhaan Legal Packet (`/invoices/[id]/samadhaan`):** *(Pro + Udyam)*
   * Formal, clean legal document layout containing Seller Udyam details, Buyer GSTIN, Invoice summary, **SHA-256 Cryptographic Delivery Proof** (with photo & signature), **Section 37(2)(g) & MSMED Section 16 Interest Calculation Table**, and Email Reminder Audit Trail.
   * Top non-printable button: **"Print / Save as PDF"** (`window.print()`).

---

## 7. Backend API Routes

1. `POST /api/ai/parse-invoice`: Accepts `multipart/form-data` (PDF/image), calls Gemini `gemini-2.5-flash` with JSON schema output, returns `{ buyer_name, gstin, invoice_no, amount, issue_date, due_date }`.
2. `POST /api/handshake/verify`: Enforces Starter cap (`<= 3` handshakes/month if `plan === 'free'`), uploads photo to Supabase Storage `vault` (or stores base64 fallback if bucket unavailable), generates real SHA-256 hash, inserts into `delivery_handshakes`, returns verified record.
3. `POST /api/invoices/[id]/settle`: Handles `action: 'pay_upi' | 'lock_mandate'`. Updates `invoices` status/mandate and recalculates buyer stats.
4. `POST /api/reminders/send`: Accepts `{ invoiceId, stage: 'pre_due' | 'due_smart_link' | 'overdue_37_2_g', recipientEmail }`. Sends formatted HTML email via **Resend** (with Smart Invoice Link and Section 37(2)(g) tax-disallowance math when overdue), appends to `invoices.reminder_logs`.
5. `GET /api/analytics/cashflow`: Fetches `workspace_settings`, `invoices` + `buyers`, and `expenses`, runs the delay-adjusted 30-day engine, returns chart data and crunch alerts.

---

## 8. Build, Verification, GitHub & Vercel Deployment Workflow

Execute these steps sequentially once code generation is complete:

### Step 1: Local Verification
1. Run `npm install` and verify zero missing dependencies.
2. Run `npm run build` and fix any TypeScript, ESLint, or Next.js App Router prerendering errors.
3. Start the dev server (`npm run dev`) and verify key routes return `200 OK`: `/`, `/invoices`, `/cashflow`, `/buyers`, `/udyam`, and a seeded `/i/[token]` route.

### Step 2: GitHub Repository Setup & Push
1. Ensure `.env.local` is listed in `.gitignore` (never commit secret keys).
2. Create a clean `README.md` with setup instructions, Supabase SQL steps, and demo walkthrough.
3. Initialize git and push to GitHub using the GitHub CLI (`gh`) or configured git remote:
   ```bash
   git init
   git add .
   git commit -m "feat: initial DuesFlow fintech MVP with programmable settlement, 37(2)(g) enforcement, and freemium gating"
   gh repo create duesflow-mvp --public --source=. --remote=origin --push
   ```
   *(If `gh` is not authenticated, prompt the user to authenticate or provide the GitHub remote URL, then run `git remote add origin <url> && git push -u origin main`.)*

### Step 3: Vercel Live Deployment
1. Deploy to Vercel using the Vercel CLI (`vercel`):
   ```bash
   npx vercel --yes
   ```
2. Add required environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_APP_URL`) via `vercel env add` or prompt the user to paste them in the Vercel dashboard.
3. Trigger a production deployment:
   ```bash
   npx vercel --prod
   ```
4. Output the final **GitHub Repository URL** and **Live Vercel Production URL**, and confirm that the QR code links on `/invoices/[id]` resolve to the live Vercel domain (`NEXT_PUBLIC_APP_URL`).