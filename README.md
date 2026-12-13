# DuesFlow — Programmable MSME Receivables & Cash-Flow Intelligence

Turns static Indian MSME invoices into programmable, dispute-proof, self-enforcing financial assets with SHA-256 Delivery Handshakes, Delay-Adjusted 30-Day Cash-Flow Forecasting, and Income Tax Act Section 37(2)(g) / MSMED Act enforcement.

## Demo Persona
- **Seller Workspace:** Baroda Furniture Works (Makarpura GIDC, Vadodara, Gujarat) — `UDYAM-GJ-24-0018492`, ₹60,000 cash balance, `6.25%` RBI Bank Rate.
- **Live Topbar Toggles:** Switch `[Free | Pro]` and `[Udyam Verified | Unregistered]` in real time to verify Freemium gating and statutory tax/interest enforcement.

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
   - `GEMINI_API_KEY`
   - `RESEND_API_KEY` & `RESEND_FROM_EMAIL`
   - `NEXT_PUBLIC_APP_URL`
3. In your Supabase SQL Editor, execute:
   1. `supabase/schema.sql`
   2. `supabase/seed.sql`
4. Run locally:
   ```bash
   npm run dev
   ```

## Judge Demo Walkthrough
1. **Overview (`/`):** Inspect the 4 KPI cards (`Total Pending`, `Overdue Amount`, `Paid This Month`, `30-Day Cash Status`) and the Day 14 cash-crunch warning triggered by ABC Traders' +15d average delay.
2. **Delay-Adjusted Cash-Flow (`/cashflow`):** View the Recharts 30-day liquidity runway dipping into red on Day 14, and add/delete expenses live.
3. **Buyer Smart Invoice Portal (`/i/tok-inv-2026-103-narmada`):** Test `Day 5 (Early)` (-2% discount), `Day 25 (Standard)`, and `Day 50 (Overdue)` (+18.75% MSMED statutory interest), complete a live photo + canvas signature SHA-256 Delivery Handshake, and test simulated UPI QR / eNACH AutoPay settlement.
4. **Invoices & AI Ingestion (`/invoices` & `/invoices/[id]`):** Upload a GST invoice PDF/image for Gemini 2.5 Flash extraction, copy Smart Link QR codes, attach Vault docs, and trigger WhatsApp/mailto/Resend escalations.
5. **Buyers (`/buyers`), Udyam Guide (`/udyam`), & Samadhaan Legal Packet (`/invoices/20000000-0000-0000-0000-000000000102/samadhaan`):** Review 0–100 Buyer Reliability Scores, walk through the 5-step Udyam checklist, and print/save the MSEFC Samadhaan legal evidence dossier.
