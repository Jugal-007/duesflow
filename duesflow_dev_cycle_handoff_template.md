# DuesFlow — Dev Cycle Handoff

> **Usage Note:** During parallel Cycles 1–2, copy this template to `HANDOFF_A.md` (Machine A) and `HANDOFF_B.md` (Machine B) so the two branches never conflict on the handoff file itself. Keep this file under **120 lines** so fresh chats load fast.

**Last Updated:** [YYYY-MM-DD HH:MM IST]
**Machine / Branch:** [Machine A - feat/core-fintech | Machine B - feat/analytics-ui]
**Last Completed Cycle:** [e.g., Cycle 0 - Foundation Lock]
**Typecheck Status (`npx tsc --noEmit`):** [PASS | FAIL]

---

## 1. Completed & Verified Files (Do Not Rebuild)
- [ ] `supabase/schema.sql` & `supabase/seed.sql` (applied on live Supabase DB)
- [ ] `src/types/database.ts` (WorkspaceSettings, Buyer, Invoice, DeliveryHandshake, Expense)
- [ ] `src/lib/finance.ts` (`calculateDynamicPrice`, `calculate37_2_gImpact`, `calculateBuyerScore`, `calculateCashFlowForecast`)
- [ ] `src/lib/gates.ts` (`canAccess`, `FREE_HANDSHAKE_LIMIT`)
- [ ] `src/lib/crypto.ts` (`generateDeliveryHash`)
- [ ] `src/app/layout.tsx`, `src/components/PlanSwitcher.tsx`, `src/components/UpgradeGate.tsx`
- [ ] *(Append newly completed files for this cycle below)*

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
- None *(If any exist, list exact `filepath:line` + error message so the next account fixes it immediately.)*

---

## 4. Exact Next Cycle Task
**Cycle:** [e.g., Cycle A1 — Buyer Smart Invoice Portal]
**Spec Reference:** [e.g., `DUESFLOW_ANTIGRAVITY_SPEC.md` Sections 5, 6.4, and 7.2–7.3]

**Files to Create / Edit:**
- [ ] `src/app/i/[token]/page.tsx`
- [ ] `src/components/DeliverySignaturePad.tsx`
- [ ] `src/app/api/handshake/verify/route.ts`
- [ ] `src/app/api/invoices/[id]/settle/route.ts`

**Acceptance Criteria:**
1. [e.g., `/i/[token]` renders live dynamic pricing with working `Day 5 | Day 25 | Day 50` simulator.]
2. [e.g., Submitting delivery photo + canvas signature writes a real SHA-256 hash to `delivery_handshakes`.]
3. [e.g., Simulated UPI / AutoPay buttons update `invoices.status` and `mandate_status` in Supabase.]
4. [`npx tsc --noEmit` passes with zero errors.]