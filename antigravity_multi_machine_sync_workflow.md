# DuesFlow — Multi-Machine, GitHub Sync & Quota-Safe Workflow

> **Instructions for Antigravity Agents:**
> Read this file at the start of every new chat thread or account switch. Follow these rules strictly to prevent merge conflicts between Machine A (Pro Trial) and Machine B (Free Plan) and to preserve 5-hour quota limits.

---

## 1. Two-Machine Division & Branching Strategy

Use **GitHub** as the single source of truth—never manually copy-paste project files between accounts.

### Phase 0: Foundation Lock (Machine A — Pro Trial ONLY, First 25 Mins)
Before Machine B writes any code, Machine A scaffolds, verifies, and pushes the frozen foundation to `main`:
- Next.js (App Router) + TypeScript + Tailwind CSS setup
- `supabase/schema.sql` & `supabase/seed.sql` (applied to the shared Supabase project)
- `src/lib/supabase.ts`
- `src/types/database.ts` (locked TypeScript interfaces)
- `src/lib/finance.ts`, `src/lib/gates.ts`, `src/lib/crypto.ts`
- `src/app/layout.tsx`, `src/components/PlanSwitcher.tsx`, `src/components/UpgradeGate.tsx`

Once Phase 0 is pushed to `main`, both machines branch off `main` and work in parallel.

### Strict File Ownership (Zero Merge Conflicts)

| Cycle | Machine A — Pro Trial (`feat/core-fintech`) | Machine B — Free Plan (`feat/analytics-ui`) |
| :--- | :--- | :--- |
| **Cycle 1** *(45 min)* | **Buyer Smart Invoice Portal:** `src/app/i/[token]/page.tsx`, `src/components/DeliverySignaturePad.tsx`, `POST /api/handshake/verify`, `POST /api/invoices/[id]/settle` | **Overview & Buyer Scores:** `src/app/page.tsx` (KPI cards + recent table) and `src/app/buyers/page.tsx` (Buyer Reliability Scores) |
| **Cycle 2** *(45 min)* | **Seller Invoices + AI & Email:** `src/app/invoices/page.tsx`, `src/app/invoices/[id]/page.tsx`, `POST /api/ai/parse-invoice`, `POST /api/reminders/send` | **Delay-Adjusted Cash Flow:** `src/app/cashflow/page.tsx`, `src/components/CashFlowChart.tsx`, `GET /api/analytics/cashflow` |
| **Cycle 3** *(30 min)* | **Merge & Deploy:** Merge `feat/analytics-ui` into `main`, run `npm run build`, push to GitHub, deploy to Vercel | **Udyam Funnel & Legal Packet:** `src/app/udyam/page.tsx` and `src/app/invoices/[id]/samadhaan/page.tsx` |

### Hard Freeze Rule
During Cycles 1–2, **neither machine** may edit `src/lib/finance.ts`, `src/lib/gates.ts`, `src/types/database.ts`, `src/app/layout.tsx`, or `supabase/schema.sql`. If a small helper is needed, place it locally inside your owned route file and refactor only during Cycle 3 merge.

---

## 2. Quota-Safe Agent Rules (Protecting the 5-Hour Limit)

1. **Scope Lock:** Execute **only** the single cycle assigned in the current prompt. Do not proactively build future cycles or refactor unrelated files.
2. **Targeted Context Only:** Never scan the entire repository at the start of a chat. Read only `AGENT_WORKFLOW.md`, your branch's handoff file (`HANDOFF_A.md` or `HANDOFF_B.md`), and the specific section of `DUESFLOW_ANTIGRAVITY_SPEC.md` relevant to the current cycle.
3. **One Chat Per Cycle:** Start a fresh chat thread every 30–45 minutes after committing and updating the handoff file so conversation history does not bloat token usage.
4. **No Automated Browser Testing:** Do not launch headless browser agents unless explicitly instructed. Verify changes with `npx tsc --noEmit` once at the end of the cycle; humans will click-test `localhost:3000`.
5. **2-Attempt Retry Cap:** If the same TypeScript or API error fails twice, stop and report the exact file, line number, and error message to the user instead of looping.
6. **Manual Secrets & SQL:** Never commit `.env.local`. Keep `.env.local` pinned in team chat so any fresh machine or account can clone, paste `.env.local`, and run `npm install` in under 2 minutes.

---

## 3. Standard Prompts for Sync & Account Handoffs

### End-of-Cycle Prompt (Run Before Switching Accounts)
```text
Run `npx tsc --noEmit` and fix any type errors in files we touched. Update HANDOFF_A.md (or HANDOFF_B.md) under 120 lines with completed files, known issues, and the exact Next Cycle Task. Stage, commit, and push all changes to the current branch.
```

### Fresh Account / New Chat Resume Prompt
```text
Read AGENT_WORKFLOW.md and HANDOFF_A.md (or HANDOFF_B.md) first. Do NOT scan the entire codebase—inspect only the files referenced in Section 4 of the handoff file and the matching section of DUESFLOW_ANTIGRAVITY_SPEC.md. Execute ONLY the "Exact Next Cycle Task", verify with `npx tsc --noEmit`, and update the handoff file when finished.
```

### Final Merge & Vercel Deploy Prompt (Machine A — Cycle 3)
```text
Pull latest main and merge origin/feat/analytics-ui into main, keeping both machines' pages intact. Run `npm run build` and fix any build errors. Push main to GitHub, deploy to Vercel (`npx vercel --prod`), and list the exact environment variables needed in the Vercel dashboard.
```