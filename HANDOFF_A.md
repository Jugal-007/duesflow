# DuesFlow — Dev Cycle Handoff (Machine A)

> **Usage Note:** Machine A owns branch `feat/core-fintech`. Keep this file under **120 lines** so fresh chats load fast.

**Last Updated:** 2026-12-13 14:05 IST
**Machine / Branch:** Machine A - main -> branch `feat/core-fintech` for Cycle A1
**Last Completed Cycle:** Cycle 0 - Foundation Lock
**Typecheck Status (`npx tsc --noEmit`):** PASS

---

## 1. Completed & Verified Files (Do Not Rebuild)
- [x] `supabase/schema.sql` & `supabase/seed.sql` (apply in Supabase SQL Editor if not yet run)
- [x] `src/types/database.ts` (`WorkspaceSettings`, `Buyer`, `Invoice`, `DeliveryHandshake`, `Expense`, `InvoiceWithRelations`)
- [x] `src/lib/supabase.ts` (`supabase`, `getSupabase`, `isSupabaseConfigured`, `DEFAULT_WORKSPACE`)
- [x] `src/lib/finance.ts` (`calculateDynamicPrice`, `calculate37_2_gImpact`, `calculateBuyerScore`, `calculateCashFlowForecast`, `formatINR`)
- [x] `src/lib/gates.ts` (`canAccess`, `evaluateGate`, `FREE_HANDSHAKE_LIMIT`)
- [x] `src/lib/crypto.ts` (`generateDeliveryHash`)
- [x] `src/app/layout.tsx`, `src/components/PlanSwitcher.tsx` (`WorkspaceProvider`, `useWorkspace`), `src/components/UpgradeGate.tsx`
- [x] `.env.example` & `.gitignore` (`.env.local` ignored)

---

## 2. Required Local Environment Variables (`.env.local` — Never Commit)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `GEMINI_API_KEY` *(Machine A only)*
- `RESEND_API_KEY` *(Machine A only)*
- `RESEND_FROM_EMAIL` *(Machine A only)*
- `NEXT_PUBLIC_APP_URL`

---

## 3. Known Bugs / Open Blockers
- None. Ensure `supabase/schema.sql` and `supabase/seed.sql` are executed on the shared Supabase project before live DB testing, and create `.env.local` from `.env.example`.

---

## 4. Exact Next Cycle Task
**Cycle:** Cycle A1 — Buyer Smart Invoice Portal, Delivery Handshake & Settlement APIs
**Branch:** Create/checkout `feat/core-fintech` from `main`
**Spec Reference:** `duesflow_antigravity_build_specification.md` Sections 3, 5, 6.4, and 7.2–7.3 (and `antigravity_multi_machine_sync_workflow.md` Hard Freeze Rule)

**Files to Create / Edit:**
- [ ] `src/app/i/[token]/page.tsx`
- [ ] `src/components/DeliverySignaturePad.tsx`
- [ ] `src/app/api/handshake/verify/route.ts`
- [ ] `src/app/api/invoices/[id]/settle/route.ts`

**Acceptance Criteria:**
1. `/i/[token]` renders mobile-first Smart Invoice Portal with live `Day 5 (Early) | Day 25 (Standard) | Day 50 (Overdue)` simulator powered by `calculateDynamicPrice`.
2. `DeliverySignaturePad.tsx` captures canvas signature + delivery photo + optional GPS + buyer email and posts to `POST /api/handshake/verify`.
3. `POST /api/handshake/verify` enforces Starter cap (`<= 3` handshakes/month via `FREE_HANDSHAKE_LIMIT`), uploads photo to `vault` bucket (or base64 fallback), computes SHA-256 via `generateDeliveryHash`, and writes to `delivery_handshakes`.
4. `POST /api/invoices/[id]/settle` handles `pay_upi` & `lock_mandate`, updating `invoices.status` / `mandate_status` and buyer stats; gated behind `smart_invoice_settlement` (`UpgradeGate`).
5. `npx tsc --noEmit` passes with zero errors.
