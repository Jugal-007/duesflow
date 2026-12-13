# DuesFlow — Implemented Features & UI Design Overhaul Brief

> **Purpose:** Complete inventory of every built feature, route, API endpoint, financial/legal engine, database table, and current UI screenshot—prepared as a single handoff document for a full UI/UX design overhaul.

---

## 1. Tech Stack & Architecture Overview

- **Framework:** Next.js `16.5.1` (App Router, Turbopack, React `19.3.1`, TypeScript `^5`)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/turbopack` `4.3.3`), CSS custom properties + `.bezel-outer` / `.bezel-inner` utilities in `src/app/globals.css`, `Geist` & `Geist Mono` fonts (`next/font/google`)
- **Database & Storage:** Supabase (`@supabase/supabase-js` `^2.120.0`) with 5 Postgres tables + `vault` public storage bucket (`supabase/schema.sql`, `supabase/seed.sql`), plus automatic seeded in-memory fallback (`src/lib/demo-data.ts`) when `.env.local` keys are absent
- **AI Extraction:** Google Gemini API (`@google/genai` `^3.9.0`, model `gemini-2.5-flash`)
- **Transactional Email:** Resend (`resend` `^6.44.0`)
- **Visualization & QR:** `recharts` (`^3.11.3`), `qrcode.react` (`^4.2.0`), `lucide-react` (`^1.91.0`)
- **Cryptography:** Node.js built-in `crypto` (`sha256`) in `src/lib/crypto.ts`

---

## 2. Core Engines, Data Model & Freemium Gating

### 2.1 Financial, Legal & Cash-Flow Engines (`src/lib/finance.ts` & `src/lib/crypto.ts`)
- **`calculateDynamicPrice()`** — Computes live payable amounts across 4 states:
  - `EARLY_DISCOUNT`: `daysSinceIssue <= earlyDiscountDays` (default 10 days) → applies `2%` early-pay discount.
  - `STANDARD`: `daysSinceIssue <= creditDays` (default 30 days) → exact unpaid principal.
  - `OVERDUE_STATUTORY`: `daysSinceIssue > creditDays` & `udyamRegistered === true` → accrues monthly-compounded `3 × rbiBankRate` (`18.75%` p.a. at `6.25%` RBI rate) per MSMED Act Section 16.
  - `OVERDUE_STANDARD`: `daysSinceIssue > creditDays` & unregistered → principal only, zero statutory interest.
- **`calculate37_2_gImpact()`** — Calculates Income Tax Act Section 37(2)(g) (formerly Section 43B(h)) impact when `udyamRegistered === true`: flags full unpaid principal as disallowed buyer deduction and computes estimated `30%` extra buyer tax hit (`Math.round(disallowedExpense * 0.3)`), noting statutory interest is strictly non-deductible under Section 23 MSMED Act.
- **`calculateBuyerScore()`** — Computes `0–100` Buyer Reliability Score:
  $$\text{score} = \text{clamp}(0, 100, \text{round}(100 - \text{avgDelayDays} \times 2.5 - \text{disputeCount} \times 15))$$
  - `80–100`: **Green (`Reliable`)** — *"Safe for standard credit terms"*
  - `50–79`: **Amber (`Slow Payer`)** — *"Require Delivery Handshake"*
  - `0–49`: **Red (`High Risk`)** — *"Demand Early-Pay or AutoPay Mandate"*
- **`calculateCashFlowForecast()`** — 30-day (`day = 0..29`) delay-adjusted liquidity engine:
  - Shifts each unpaid invoice's expected inflow date by `Math.max(0, buyer.avg_delay_days)`.
  - Plots daily inflows vs. scheduled expenses (`expenses` table), computes daily running balance, and flags the first `crunchAlert` (`balance < 0`) with `shortfallAmount`, `triggerExpense`, and `culpritInvoice`.
- **`generateDeliveryHash()`** (`src/lib/crypto.ts`) — Generates a 64-char SHA-256 hex digest over `{ invoiceId, amount, timestamp, gpsCoords, photoUrl, verifiedEmail }`.
- **`formatINR()`** — Formats amounts using `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })`.

### 2.2 Freemium & Eligibility Gating (`src/lib/gates.ts` & `src/components/UpgradeGate.tsx`)
Live workspace switches in `src/components/PlanSwitcher.tsx` (`Starter (Free) | Pro (₹999/mo)` and `Udyam Verified | Unregistered`, persisted to `localStorage` and synced to Supabase `workspace_settings`):

| Feature Key | Starter (`free`) | Pro (`pro`) | Udyam Required? |
| :--- | :--- | :--- | :--- |
| Manual Invoices, Vault, `mailto:` / WhatsApp `wa.me` | Included | Included | No |
| `unlimited_handshakes` | Capped at `3`/month (`FREE_HANDSHAKE_LIMIT`) | Unlimited | No |
| `ai_invoice_parse` | Locked (`UpgradeGate`) | Gemini 2.5 Flash extraction | No |
| `smart_invoice_settlement` | Locked (`UpgradeGate`) | Simulated UPI + eNACH AutoPay | No |
| `automated_reminders` | Locked (`UpgradeGate`) | Staged Resend emails | No |
| `buyer_reliability_score` | `Avg. Days Late` badge only | Full 0–100 score + policy | No |
| `cashflow_forecast` | Locked (`UpgradeGate`) | 30-day Recharts runway + alerts | No |
| `section_37_2_g` | Locked (`UpgradeGate`) | Active tax disallowance + CA notice | **Yes** |
| `samadhaan_packet` | Locked (`UpgradeGate`) | Print-ready MSEFC dossier | **Yes** |

### 2.3 Database Schema & Seed Data (`supabase/schema.sql`, `supabase/seed.sql`, `src/types/database.ts`)
- **`workspace_settings`**: Demo persona **Baroda Furniture Works** (`UDYAM-GJ-24-0018492`, `₹60,000` cash balance, `6.25%` RBI rate).
- **`buyers`**: 4 seeded B2B buyers (**ABC Traders** `+15d`, **RK Interiors** `-2d`, **Apex Hospitality Pvt Ltd** `+28d`, **Narmada Office Solutions** `+5d`).
- **`invoices`**: 4 seeded invoices (`INV-2026-101` through `INV-2026-104`) with embedded `documents` JSONB and `reminder_logs` JSONB.
- **`delivery_handshakes`**: SHA-256 proof records (pre-seeded on `INV-2026-102`).
- **`expenses`**: 3 seeded outflows (`Worker Salaries & Wages` `₹65,000`, `Workshop Rent` `₹25,000`, `Electricity & Timber Restock` `₹10,000`) creating a Day 14 `-₹30,000` cash crunch triggered by ABC Traders' `+15d` delay.

---

## 3. Implemented Routes, Components & APIs

### 3.1 Frontend Pages
1. **Executive Overview (`/`)** — `src/app/page.tsx`, `src/app/OverviewClient.tsx`
   - Workspace status badges (`Baroda Furniture Works`, Udyam badge / CTA to `/udyam`, `Seeded Preview` indicator).
   - **Trigger Scheduled Email Cycle** button (calls `/api/reminders/send` for overdue/pending invoices, gated behind Pro).
   - 4 KPI cards: `Total Pending`, `Overdue Amount` (with buyer tax hit), `Paid This Month` (with cash balance), `30-Day Cash Status`.
   - Delay-adjusted Cash-Crunch Early Warning banner linking to `/cashflow`.
   - `Active MSME Receivables` table with status pills, SHA-256 handshake badge, and quick links to `/invoices/[id]`, `/i/[token]`, and `/invoices/[id]/samadhaan`.
2. **Invoices & AI Ingestion (`/invoices`)** — `src/app/invoices/page.tsx`, `src/app/invoices/InvoicesClient.tsx`
   - Status filter pills (`All`, `Pending`, `Overdue`, `Partial`, `Paid`).
   - 45-day MSMED statutory ceiling progress indicator per invoice (`Day X / 45d`).
   - **Add Invoice Modal** (`<dialog>`): Manual buyer/invoice entry (Free) + **AI Auto-Fill from GST PDF/Image** dropzone calling `POST /api/ai/parse-invoice` (Pro).
3. **Invoice Detail, QR & Document Vault (`/invoices/[id]`)** — `src/app/invoices/[id]/page.tsx`, `src/app/invoices/[id]/InvoiceDetailClient.tsx`
   - 45-day statutory countdown progress bar + live principal, payable today, and Section 37(2)(g) tax-hit cards.
   - Smart Link QR code (`QRCodeSVG`) + **Copy Smart Link** + **Open Buyer Portal** CTA.
   - **Document Vault & Delivery Proof:** Attach POs/challans/receipts (uploads to Supabase `vault` bucket or data-URL fallback) + verified SHA-256 Delivery Handshake card (photo, signature SVG, GPS coords, email, 64-char hash).
   - **Reminders & Statutory Escalation Panel:** Free `mailto:` + WhatsApp `wa.me` share links; Pro staged Resend triggers (`Pre-Due`, `Due Smart Link`, `Sec 37(2)(g) CA Notice`) + live audit log.
   - Export button linking to `/invoices/[id]/samadhaan`.
4. **Public Buyer Smart Invoice Portal (`/i/[token]`)** — `src/app/i/[token]/page.tsx`, `src/app/i/[token]/SmartInvoiceClient.tsx`, `src/components/DeliverySignaturePad.tsx`
   - Zero-login buyer link with **Demo Day Simulator** (`Day 5 (Early)`, `Day 25 (Standard)`, `Day 50 (Overdue)`, `Actual`).
   - Live programmable price breakdown (Early-Pay 2% discount vs. standard vs. 18.75% p.a. MSMED compound interest + Section 37(2)(g) tax impact).
   - **Step 1 — Zero-Dispute Delivery Handshake:** Compressed photo/challan upload, high-DPI HTML5 `<canvas>` signature pad (`DeliverySignaturePad.tsx`), optional GPS capture, and buyer email → submits to `POST /api/handshake/verify`.
   - **Step 2 — Programmable Settlement (Pro):** Simulated **UPI Pay Now** QR modal and **Lock 30-Day Credit via eNACH / UPI AutoPay** calling `POST /api/invoices/[id]/settle`.
5. **Buyers & Reliability Scores (`/buyers`)** — `src/app/buyers/page.tsx`, `src/app/buyers/BuyersClient.tsx`
   - 2-column buyer directory showing `Avg. Days Late` badge, `Open Exposure`, `On-Time Rate`, `Disputes / Inv` (Starter).
   - Pro-gated 0–100 `Reliability Score` bar, Green/Amber/Red risk tier badge, and credit policy guardrail.
6. **Delay-Adjusted Cash-Flow Forecast (`/cashflow`)** — `src/app/cashflow/page.tsx`, `src/app/cashflow/CashFlowClient.tsx`, `src/components/CashFlowChart.tsx`
   - Pro-gated Recharts `AreaChart` with dynamic gradient crossing `₹0` (`ReferenceLine`), custom daily event tooltip, and red shortfall trough shading.
   - Red Cash-Crunch Warning banner identifying the exact culprit buyer/invoice and unfunded expense.
   - Live `Scheduled Outflows & Expenses` list + `Add Upcoming Expense` form (persists to Supabase `expenses` when configured and recalculates chart live).
7. **Guided Udyam Registration Funnel (`/udyam`)** — `src/app/udyam/page.tsx`
   - Free 5-step interactive MSME onboarding checklist (Aadhaar, PAN, GSTIN, NIC Code, Free Portal Filing) with live progress bar and **Simulate Udyam Verification** toggle.
8. **Print-Ready MSME Samadhaan Legal Packet (`/invoices/[id]/samadhaan`)** — `src/app/invoices/[id]/samadhaan/page.tsx`, `src/app/invoices/[id]/samadhaan/SamadhaanClient.tsx`
   - Pro + Udyam formal white-paper claim dossier for MSEFC / MSME Samadhaan filing: Claimant & Respondent GSTIN details, Section 16 & Section 37(2)(g) interest calculation table, SHA-256 Delivery Proof with photo & signature, reminder audit trail, and **Print / Save as PDF** (`window.print()`, `print:hidden` toolbar).

### 3.2 Backend API Routes
- `POST /api/ai/parse-invoice` — Accepts `multipart/form-data` PDF/image, checks `ai_invoice_parse` gate, calls Gemini `gemini-2.5-flash` with strict JSON `responseSchema`, returns `{ buyer_name, gstin, invoice_no, amount, issue_date, due_date }`.
- `POST /api/handshake/verify` — Enforces Starter 3/month cap (`FREE_HANDSHAKE_LIMIT`), uploads photo to Supabase Storage `vault` (with base64 fallback), computes SHA-256 via `generateDeliveryHash()`, inserts into `delivery_handshakes`.
- `POST /api/invoices/[id]/settle` — Checks `smart_invoice_settlement` gate, handles `action: 'pay_upi' | 'lock_mandate'`, updates `invoices` (`status`, `paid_amount`, `mandate_status`).
- `POST /api/reminders/send` — Checks `automated_reminders` (and `section_37_2_g` for `overdue_37_2_g`), sends HTML email via Resend if `RESEND_API_KEY` is configured (or audit-log simulation fallback), appends to `invoices.reminder_logs`.
- `GET /api/analytics/cashflow` — Server endpoint returning workspace, invoices, expenses, and computed 30-day `calculateCashFlowForecast()` payload.

---

## 4. Current UI Screenshots (1440×900 Desktop)

> Captured from the running production build (`next start` on `http://localhost:3000`) in seeded preview mode (`Pro` + `Udyam Verified`).

### 4.1 Executive Overview (`/`)
![Executive Overview](./docs/screenshots/01-overview.png)
- **Layout:** Top header + wrapped demo controls row, workspace pill strip, 4 equal-width KPI bezel cards, full-width crimson cash-crunch banner, and `Active MSME Receivables` table.

### 4.2 Invoices & AI Ingestion (`/invoices`)
![Invoices & AI Ingestion](./docs/screenshots/02-invoices.png)
- **Layout:** Filter tabs (`All`, `Pending`, `Overdue`, `Partial`, `Paid`), `+ Add Invoice` modal trigger, and 7-column ledger showing 45-day statutory window and handshake verification state.

### 4.3 Delay-Adjusted Cash-Flow Forecast (`/cashflow`)
![Delay-Adjusted Cash-Flow Forecast](./docs/screenshots/03-cashflow.png)
- **Layout:** Starting/Day 30 balance pills, red shortfall alert card, Recharts 30-day `AreaChart` with dashed `₹0` floor and red trough gradient; expense list & add form sit below the fold.

### 4.4 Buyers & Reliability Scores (`/buyers`)
![Buyers & Reliability Scores](./docs/screenshots/04-buyers.png)
- **Layout:** 2×2 grid of double-bezel cards showing `Avg. Days Late` badges, 3 inset stats (`Open Exposure`, `On-Time Rate`, `Disputes / Inv`), progress bar, and policy recommendation.

### 4.5 Public Buyer Smart Invoice & Delivery Handshake (`/i/[token]`)
![Public Buyer Smart Invoice Portal](./docs/screenshots/05-smart-invoice-portal.png)
- **Layout:** Centered single-column portal with `Demo Day Simulator`, `INV-2026-103` live pricing card (`₹44,100` early-pay total), and Step 1 photo/canvas signature handshake form. *(Note: currently renders the seller's global app header above it.)*

### 4.6 Guided Udyam Registration (`/udyam`)
![Guided Udyam Registration](./docs/screenshots/06-udyam-guide.png)
- **Layout:** Centered funnel with `Official Portal` external link, 5-step readiness progress bar (`100%` when verified), and interactive step cards.

### 4.7 Invoice Detail, QR & Document Vault (`/invoices/[id]`)
![Invoice Detail and Document Vault](./docs/screenshots/07-invoice-detail.png)
- **Layout:** 2-column split (left: 45-day statutory countdown, Document Vault + SHA-256 Delivery Proof card, Reminders panel below the fold; right: white QR code card + Smart Link actions).

### 4.8 MSME Samadhaan Legal Packet (`/invoices/[id]/samadhaan`)
![MSME Samadhaan Legal Packet](./docs/screenshots/08-samadhaan-packet.png)
- **Layout:** Non-printable dark toolbar + crisp white print-ready legal dossier (`MSEFC / MSME SAMADHAAN STATUTORY CLAIM DOSSIER`).

---

## 5. Current Design Audit & Friction Points for Overhaul

Based on direct inspection of `src/app/layout.tsx`, `src/app/globals.css`, and all 8 screenshots above:

1. **Header & Demo Bar Wrapping (`src/app/layout.tsx` + `PlanSwitcher.tsx`):**
   - At `1440px`, `flex-wrap` pushes the `Free / Pro` + `Udyam Verified / Unregistered` + `Baroda Furniture Works` controls onto a **second row** inside the sticky header, consuming ~105px of vertical viewport height on every page.
2. **Missing Active Navigation State (`src/app/layout.tsx`):**
   - `NAV_LINKS` does not use `usePathname()`, so `Overview`, `Invoices`, `Cash-Flow`, `Buyers`, and `Udyam Guide` render identically without highlighting the active route.
3. **Public Buyer Route (`/i/[token]`) Leaking Seller Navigation:**
   - Because the seller `<header>` lives directly in root `src/app/layout.tsx`, external B2B buyers opening `/i/[token]` see the seller's internal `Overview / Invoices / Cash-Flow / Buyers / Udyam Guide` navigation and `Free / Pro` switcher.
4. **Visual Monotony & Card Hierarchy (`src/app/globals.css`):**
   - Every container uses the same `.bezel-outer` / `.bezel-inner` dark navy box (`#0b101d` on `#070a12`), creating low contrast between primary KPIs, secondary tables, and warning banners.
   - `font-mono` is applied to several prose pills (`Baroda Furniture Works` pill, `Checklist item:...`, `Day X of 45`), whereas monospace should be reserved strictly for INR figures, dates, GSTINs, and SHA-256 hashes.
5. **Above-the-Fold Density & Vertical Flow:**
   - `/cashflow` pushes the `Scheduled Outflows & Expenses` management panel completely below the fold at `1440×900`.
   - `/invoices/[id]` pushes the `Reminders & Statutory Escalation` controls below the fold.
   - `/invoices/[id]` displays a stark unframed white QR box against dark slate without subtle visual integration.
6. **Palette & Brand Direction Opportunity:**
   - The original build spec (`duesflow_antigravity_build_specification.md`) noted a crisp Indian Fintech aesthetic (e.g., high-trust light/editorial or refined dark institutional fintech palette). Currently, the dark-navy hackathon aesthetic can be completely redesigned (light-first fintech workspace, bento dashboard, left sidebar rail + compact utility bar, refined typography scale, custom micro-interactions, and clean print-mode separation).

---

## 6. Design Overhaul Handoff Guardrails (Do Not Break)

When performing the complete UI/UX overhaul, preserve these functional contracts:
- **Route & Param Contracts:** Keep all App Router paths (`/`, `/invoices`, `/invoices/[id]`, `/invoices/[id]/samadhaan`, `/cashflow`, `/buyers`, `/udyam`, `/i/[token]`) and API endpoints (`/api/**`) intact.
- **Workspace State Context:** Keep `useWorkspace()` (`workspace`, `setPlan`, `setUdyamRegistered`, `isUpdating`) from `PlanSwitcher.tsx` wired to all `canAccess()` / `evaluateGate()` checks and `UpgradeGate` modals.
- **Core Component Props & Logic:**
  - Do not alter financial math in `src/lib/finance.ts` or gating rules in `src/lib/gates.ts`.
  - Keep `DeliverySignaturePad.tsx` high-DPI `<canvas>` touch/pointer drawing + image compression + GPS capture working cleanly on mobile viewports (`375px`).
  - Keep `CashFlowChart.tsx` `ResponsiveContainer` inside an explicit-height container (`min-w-0`) so Recharts renders without zero-height collapse.
  - Keep `@media print` and `print:hidden` classes on `/invoices/[id]/samadhaan` so **Print / Save as PDF** outputs a clean white legal document.

---

## 7. Ready to Push for Design Overhaul

To commit and push this documentation + screenshots before starting the overhaul:
```powershell
git add FEATURES_AND_DESIGN_OVERHAUL.md docs/screenshots/
git commit -m "docs: add complete feature inventory, UI screenshots, and design overhaul brief"
git push -u origin feat/analytics-ui
```
*(Note: `.env.local` is ignored by `.gitignore` and will not be committed.)*
