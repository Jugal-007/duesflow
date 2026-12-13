# DuesFlow — Dev Cycle Handoff (Machine A)

> **Usage Note:** Machine A owns branch `feat/core-fintech`. Keep this file under **120 lines** so fresh chats load fast.

**Last Updated:** 2026-12-13 14:35 IST
**Machine / Branch:** Machine A - `feat/core-fintech`
**Last Completed Cycle:** Cycle A1 — Buyer Smart Invoice Portal, Delivery Handshake & Settlement APIs
**Typecheck Status (`npx tsc --noEmit`):** PASS

---

## 1. Completed & Verified Files (Do Not Rebuild)
- [x] `supabase/schema.sql` & `supabase/seed.sql` (Cycle 0)
- [x] `src/types/database.ts`, `src/lib/supabase.ts`, `src/lib/finance.ts`, `src/lib/gates.ts`, `src/lib/crypto.ts` (Cycle 0 — Hard Frozen)
- [x] `src/app/layout.tsx`, `src/components/PlanSwitcher.tsx`, `src/components/UpgradeGate.tsx` (Cycle 0 — Hard Frozen)
- [x] `src/app/i/[token]/page.tsx` & `src/app/i/[token]/SmartInvoiceClient.tsx` (Buyer Smart Invoice Portal + Day 5/25/50 simulator + UPI QR modal)
- [x] `src/components/DeliverySignaturePad.tsx` (Photo capture, HTML5 pointer canvas signature, optional GPS, Starter cap `UpgradeGate`)
- [x] `src/app/api/handshake/verify/route.ts` (Starter 3/mo cap, `vault` Storage upload + base64 fallback, SHA-256 hash, `delivery_handshakes` upsert)
- [x] `src/app/api/invoices/[id]/settle/route.ts` (Pro `pay_upi` & `lock_mandate`, updates `invoices` and recalculates `buyers` stats)

---

## 2. Required Local Environment Variables (`.env.local` — Never Commit)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `GEMINI_API_KEY` *(Required for Cycle A2)*
- `RESEND_API_KEY` *(Required for Cycle A2)*
- `RESEND_FROM_EMAIL` *(Required for Cycle A2)*
- `NEXT_PUBLIC_APP_URL`

---

## 3. Known Bugs / Open Blockers
- None.

---

## 4. Exact Next Cycle Task
**Cycle:** Cycle A2 — Seller Invoices + AI Ingestion & Automated Email Reminders
**Branch:** `feat/core-fintech`
**Spec Reference:** `duesflow_antigravity_build_specification.md` Sections 3, 6.3, and 7.1, 7.4 (and `antigravity_multi_machine_sync_workflow.md` Hard Freeze Rule)

**Files to Create / Edit:**
- [ ] `src/app/invoices/page.tsx` (Invoice list + Add Invoice modal with Manual Free entry & Pro AI GST PDF auto-fill)
- [ ] `src/app/invoices/[id]/page.tsx` (Status badge, 15/45-day statutory countdown, QR Code `qrcode.react` to `/i/[token]`, Document Vault, SHA-256 Proof card, Free `mailto:`/`wa.me` + Pro Resend reminders panel, link to `/invoices/[id]/samadhaan`)
- [ ] `src/app/api/ai/parse-invoice/route.ts` (Gemini `gemini-2.5-flash` structured JSON extraction from GST PDF/image)
- [ ] `src/app/api/reminders/send/route.ts` (Resend HTML staged emails + Section 37(2)(g) compliance notice + `invoices.reminder_logs` append)

**Acceptance Criteria:**
1. `/invoices` allows manual creation (Free) and AI PDF/image auto-fill via `POST /api/ai/parse-invoice` (Pro gated).
2. `/invoices/[id]` renders Smart Link QR code, Vault documents/handshake proof, `mailto:`/`wa.me` free actions, and Pro Resend triggers with live `reminder_logs`.
3. `npx tsc --noEmit` passes with zero errors.
