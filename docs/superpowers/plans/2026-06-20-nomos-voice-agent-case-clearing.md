# Nomos Voice Agent — Case Clearing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an autonomous agent that clears stuck German energy cases by placing real phone calls (ElevenLabs + Twilio), taking the resulting action, and producing a graded, reported outcome.

**Architecture:** Next.js (App Router) on Vercel. All server work is API routes + Vercel Cron — ElevenLabs runs the call and webhooks us back. A pure-function **orchestration core** (state machine + decision brain) is DB-agnostic and unit-tested in isolation; thin API routes adapt it to Drizzle/Postgres. We build **both sides** of the call: a Nomos caller agent and a persona-switching counterparty clerk agent seeded with each case's answer key.

**Tech Stack:** Next.js 15 (App Router, TypeScript), Tailwind + shadcn/ui, Drizzle ORM + Neon Postgres, ElevenLabs Conversational AI (custom OpenAI LLM key), Twilio, OpenAI (`gpt-4o-mini` for extraction/judge/translation), Vitest for unit tests, Zod for schema validation.

---

## Tech decisions (resolving spec §12)

- **ORM/DB:** Drizzle + Neon serverless Postgres. `DATABASE_URL` from env.
- **Models:** Call reasoning LLM = `gpt-4o` (configured *inside* the ElevenLabs agent). Extraction, English translation, and LLM-judge = `gpt-4o-mini` via OpenAI API.
- **Validation:** Zod schemas shared between API and core.
- **Tests:** Vitest. The orchestration core, state machine, extraction parsing, and scorecard are **pure functions** — testable with zero DB or network. UI and webhook wiring are verified by smoke checks, not TDD.

---

## Build order & parallelization

```
PHASE 0  (sequential — ONE worker, the shared contract)
  Task 0  Scaffold + deps + Drizzle schema + shared types/Zod + DB client + env

PHASE 1  (PARALLEL — independent units, distinct directories, build against the Phase 0 contract)
  U1  Seed data            data/seed.ts                     (depends: schema)
  U2  Orchestration core   lib/core/**                      (pure, no DB)
  U3  Voice integration    lib/voice/**                     (ElevenLabs + Twilio clients)
  U4  Extraction + eval    lib/eval/**                      (pure + OpenAI)
  U5  Cases API            app/api/cases/**                 (adapts U2 to DB)
  U6  Call lifecycle API   app/api/calls/**, app/api/elevenlabs/**
  U7  Reminders + cron      app/api/cron/**, lib/reminders.ts
  U8  UI: case board+detail app/(app)/cases/**, components/case/**
  U9  UI: call review       app/(app)/calls/**, components/call/**
  U10 UI: admin + demo      app/(app)/admin/**, components/admin/**

PHASE 2  (sequential — integration)
  Task I  Wire routes ↔ core ↔ UI, e2e smoke of one case, README
```

**Collision avoidance:** every Phase 1 unit owns its own directory. Shared files (`package.json`, `schema.ts`, `types.ts`) are frozen after Phase 0 — Phase 1 units import from them but never edit them. Any new dependency a unit needs is listed in its task and installed in Phase 0 up front.

---

## PHASE 0

### Task 0: Foundation contract

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `drizzle.config.ts`, `.env.example`, `vitest.config.ts`
- Create: `lib/db/schema.ts` — Drizzle tables for all entities
- Create: `lib/db/client.ts` — Neon/Drizzle client
- Create: `lib/types.ts` — shared TS types + Zod schemas (the cross-unit contract)

- [ ] **Step 1: Scaffold Next.js + install all deps**

```bash
npx create-next-app@latest . --typescript --tailwind --app --no-src-dir --import-alias "@/*" --use-npm --yes
npm i drizzle-orm @neondatabase/serverless zod openai twilio
npm i -D drizzle-kit vitest @types/node
npx shadcn@latest init -d
```

- [ ] **Step 2: Define the schema** in `lib/db/schema.ts`

Tables (Drizzle `pgTable`): `suppliers`, `dsos`, `meterOperators`, `marketLocations`, `meters`, `customers`, `cases`, `calls`, `reminders`, `actions`. Mirror spec §5 exactly. Enums as Postgres enums or `text` with a Zod union. Key columns:

```ts
// cases
id: text primary key, customerId: text → customers.id,
intent: text,            // supplier_change | contract_termination | grid_fee_reduction
                         // | solar_feedin | missing_info | registration_failure
source: text,            // customer | system
title, priority: text,
status: text,            // open | calling | processing | waiting | needs_human | closed
currentCounterpartyType: text, currentCounterpartyId: text,
groundTruth: jsonb,      // keyed by counterparty (spec §4)
registrationStatus: text, missingFields: jsonb,  // string[]
finalReport: text, nextAction: jsonb,
createdAt, updatedAt, closedAt: timestamp

// calls
id, caseId, counterpartyType, counterpartyId, toNumber, fromNumber,
elevenlabsConversationId, twilioCallSid, status,
transcriptDe: jsonb, transcriptEn: jsonb,   // [{role, text}]
extraction: jsonb, scorecard: jsonb, note: text, recordingUrl: text,
createdAt, endedAt

// reminders: id, caseId, dueAt, reason, context, status, fromCallId
// actions:   id, caseId, seq:int, type, description, fromCallId, result, actor, createdAt
```

- [ ] **Step 3: Define shared types + Zod in `lib/types.ts`** — the contract every unit imports:

```ts
export const INTENTS = ["supplier_change","contract_termination","grid_fee_reduction",
  "solar_feedin","missing_info","registration_failure"] as const;
export const CASE_STATES = ["open","calling","processing","waiting","needs_human","closed"] as const;
export const COUNTERPARTIES = ["dso","supplier","meter_operator"] as const;

// What an agent extracts from a finished call
export const ExtractionSchema = z.object({
  diagnosis: z.string().nullable(),
  nextStep: z.string().nullable(),
  maloConfirmed: z.string().nullable(),
  referenceNumber: z.string().nullable(),
  readbackCorrect: z.boolean(),
  handsOffTo: z.enum(COUNTERPARTIES).nullable(),
  needsCallback: z.object({ days: z.number() }).nullable(),
  revealedValue: z.string().nullable(),      // billing address / missing field / corrected MaLo
});
export type Extraction = z.infer<typeof ExtractionSchema>;

// The brain's decision
export const ACTION_TYPES = ["place_followup_call","update_record","retrigger_registration",
  "create_reminder","handoff_email","escalate_human","close"] as const;
export const DecisionSchema = z.object({
  actionType: z.enum(ACTION_TYPES),
  params: z.record(z.any()),
  rationale: z.string(),
  nextState: z.enum(["calling","waiting","needs_human","closed"]),
});
export type Decision = z.infer<typeof DecisionSchema>;

export const ACTION_LOG_TYPES = ["placed_call","recorded_outcome","updated_record",
  "retriggered_registration","created_reminder","handed_off_to_email_agent",
  "escalated_to_human","closed_case"] as const;
```

- [ ] **Step 4:** DB client in `lib/db/client.ts` (`drizzle(neon(process.env.DATABASE_URL!))`), `drizzle.config.ts`, `.env.example` (`DATABASE_URL`, `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_NOMOS_AGENT_ID`, `ELEVENLABS_CLERK_AGENT_ID`, `ELEVENLABS_PHONE_NUMBER_ID`, `TWILIO_*`, `CRON_SECRET`, `PUBLIC_URL`).

- [ ] **Step 5:** `npx tsc --noEmit` passes. Commit `feat: foundation scaffold, schema, shared types`.

---

## PHASE 1 — parallel units

### U1: Seed data
**Files:** Create `data/seed.ts`, `data/fixtures.ts`
- [ ] Encode the 3 Nomos fixtures (CASE-A/B/C) + our UC-1 (billing) and UC-2 (onboarding) cases from spec §10, each with entities (supplier=Nomos, a DSO, meter operator, MaLo, meter, customer) and `groundTruth` keyed by counterparty.
- [ ] `seed.ts` upserts all rows via the Drizzle client. Run: `npx tsx data/seed.ts`. Acceptance: rows present, every case has a counterparty + ground-truth.
- [ ] Commit `feat: seed entities and fixture cases`.

### U2: Orchestration core (PURE — no DB, no network)
**Files:** Create `lib/core/stateMachine.ts`, `lib/core/brain.ts`, `lib/core/report.ts`; Test `lib/core/*.test.ts`
- [ ] **stateMachine.ts** — `transition(state, decision.nextState)` with the legal-transition table from spec §7; throws on illegal. TDD: test open→calling, calling→processing, processing→{calling|waiting|needs_human|closed}, waiting→calling; illegal transitions throw.
- [ ] **brain.ts** — `decide(case, extraction): Decision`. Pure mapping per spec §7 branch table (uses `extraction.handsOffTo`, `needsCallback`, `diagnosis`+`nextStep`, mismatch → escalate). TDD each branch row with a fixture extraction → expected `actionType`+`nextState`.
- [ ] **report.ts** — `buildReport(case, actions[]): string` — plain-language report from the ordered action list. TDD: given actions → contains each description in order + outcome line.
- [ ] Commit per function. Acceptance: `npx vitest run lib/core` green.

### U3: Voice integration
**Files:** Create `lib/voice/elevenlabs.ts`, `lib/voice/clerkPersona.ts`, `lib/voice/prompts.ts`; Test `lib/voice/*.test.ts`
- [ ] **prompts.ts** — `nomosSystemPrompt(case)` and `clerkSystemPrompt(case, counterparty)` (German). Encodes spec §8 call sub-protocol: AI disclosure first, offer the four facts, MaLo digit-by-digit read-back, win = diagnosis+next step. Clerk prompt injects `groundTruth[counterparty]`. TDD: prompt string contains the MaLo, the disclosure rule, and (clerk) the seeded `reveals`.
- [ ] **elevenlabs.ts** — `startOutboundCall({caseId, toNumber, dynamicVariables, promptOverride})` → POST ElevenLabs outbound-call API; returns `{conversationId, callSid}`. `getConversation(id)` → transcript+analysis. Network calls guarded by `ELEVENLABS_CALLS_ENABLED` (dry-run returns the payload).
- [ ] **clerkPersona.ts** — `buildPersonalizationResponse(activeCall, case)` → `{dynamic_variables, overrides:{agent:{prompt:{prompt}, first_message}}}` for the personalization webhook (spec §4). TDD: returns DSO persona + seeded reveal for a DSO-targeted call.
- [ ] Commit per file. Acceptance: vitest green; dry-run payload shape matches ElevenLabs docs.

### U4: Extraction + evaluation
**Files:** Create `lib/eval/extract.ts`, `lib/eval/translate.ts`, `lib/eval/scorecard.ts`, `lib/eval/judge.ts`; Test `lib/eval/*.test.ts`
- [ ] **extract.ts** — `extractFromTranscript(transcriptDe): Promise<Extraction>` via OpenAI `gpt-4o-mini` with `response_format` json + `ExtractionSchema` validation.
- [ ] **translate.ts** — `translate(transcriptDe): Promise<TranscriptEn>` (German→English, per-turn).
- [ ] **scorecard.ts** — PURE `score(case, extraction): Scorecard` — objective answer-key checks (spec §9): AI-disclosed-first (from transcript flag), diagnosis present, next step present, MaLo readback correct vs `case.groundTruth`, "diagnosis AND next step" win. TDD every check with pass + fail fixtures.
- [ ] **judge.ts** — `judge(transcriptDe): Promise<{helgaScore, naturalness, talkedOver, notes}>` via `gpt-4o-mini`, English output.
- [ ] Commit per file. Acceptance: `scorecard.test.ts` green; extract/judge return schema-valid objects against a recorded transcript fixture.

### U5: Cases API
**Files:** Create `app/api/cases/route.ts` (GET list, POST), `app/api/cases/[id]/route.ts` (GET), `app/api/cases/[id]/start/route.ts` (POST), `lib/db/cases.ts` (repository)
- [ ] `lib/db/cases.ts` — `listCases()`, `getCase(id)` (with calls/actions/reminders), `appendAction()`, `setState()`, `applyDecision(case, decision)` (writes Action + mutates DB + transitions via U2 `transition`).
- [ ] `start/route.ts` — picks up case: `open→calling`, then calls U3 `startOutboundCall` with U3 prompt + records active-call context for the personalization webhook. Acceptance: POST returns the created Call; case status = `calling`.
- [ ] Commit. Acceptance: `curl /api/cases` returns seeded cases.

### U6: Call lifecycle API
**Files:** Create `app/api/elevenlabs/personalization/route.ts`, `app/api/elevenlabs/webhook/route.ts`, `app/api/calls/[id]/route.ts`
- [ ] **personalization** — receives `{caller_id, called_number, call_sid}`, correlates to the active pending call (most recent `calling` case), returns U3 `buildPersonalizationResponse`. The persona-switch (spec §4).
- [ ] **webhook** — on call end: store `transcriptDe`, run U4 `extract` + `translate` + `scorecard` + `judge` (auto), then U2 `decide` → U5 `applyDecision` (writes Action, transitions, loops/closes). If decision is `place_followup_call`, trigger the next call.
- [ ] Validate webhook signatures. Acceptance: posting a recorded ElevenLabs end-event advances a `calling` case to its `nextState` with a scored call + action.
- [ ] Commit.

### U7: Reminders + cron
**Files:** Create `app/api/cron/reminders/route.ts`, `lib/reminders.ts`
- [ ] `lib/reminders.ts` — `createReminder(caseId, days, reason, context)`, `dueReminders()`, `fireReminder(id)` (re-enters `calling` with saved context as a dynamic variable). Demo affordance: `fireReminder` callable directly ("fire now").
- [ ] `cron/reminders/route.ts` — auth via `CRON_SECRET`; sweeps `dueReminders()` → `fireReminder`. Add `vercel.json` cron entry (every minute) — this is the only edit to a shared config file, owned by U7.
- [ ] Commit. Acceptance: a reminder with `dueAt<=now` fires and moves its case to `calling`.

### U8: UI — case board + detail
**Files:** Create `app/(app)/cases/page.tsx` (board), `app/(app)/cases/[id]/page.tsx` (detail), `components/case/CaseCard.tsx`, `components/case/ActionTimeline.tsx`, `components/case/StatusBadge.tsx`
- [ ] Board groups cases by `status` (6 columns); card shows intent, counterparty, scorecard pass/fail glyph. Detail shows header, ordered Action timeline, calls list, reminders, `finalReport`. Fetches from U5 API; type-only import of `lib/types`. "Start case" button → POST `/api/cases/[id]/start`.
- [ ] Commit. Acceptance: board renders seeded cases; detail renders a case's actions/calls.

### U9: UI — call review
**Files:** Create `app/(app)/calls/[id]/page.tsx`, `components/call/TranscriptColumns.tsx`, `components/call/Scorecard.tsx`, `components/call/AudioPlayer.tsx`
- [ ] Side-by-side `transcriptDe`↔`transcriptEn`, objective scorecard (green/red), LLM-judge panel (Helga score + notes), audio playback from `recordingUrl`. Fetches `/api/calls/[id]`.
- [ ] Commit. Acceptance: renders a completed call's transcript + scorecard.

### U10: UI — admin + demo controls
**Files:** Create `app/(app)/admin/page.tsx`, `components/admin/EntityTables.tsx`, `components/admin/DemoBar.tsx`
- [ ] CRUD-ish views for suppliers/DSOs/meter operators/customers/MaLos/meters (read + seed trigger is enough for the hackathon). DemoBar: "fire reminder now," counterparty toggle (AI clerk vs human number).
- [ ] Commit. Acceptance: admin lists entities; demo controls hit their endpoints.

---

## PHASE 2

### Task I: Integration + e2e smoke
**Files:** Modify route/UI glue as needed; Create `README.md`
- [ ] Run seed, start the app, drive **UC-2 (onboarding)** end-to-end against the AI clerk (or a dry-run/mocked webhook): case `open→calling→processing→closed` with a scored call, an action trail, and an assembled report.
- [ ] Verify the `place_followup_call` branch (UC-6) hops counterparties, and a reminder (UC-5) round-trips via "fire now."
- [ ] README: setup, env, seed, how to run a demo case. Commit `docs: README + e2e smoke`.

---

## Self-review notes
- **Spec coverage:** entities (Task0/U1), two-sided call + persona switch (U3/U6), MaLo readback as scored sub-protocol (U3 prompts + U4 scorecard), action log (U2 report + U5 applyDecision), state machine + brain (U2), auto-eval (U4 + U6 auto-run), reminders/cron + demo fire-now (U7/U10), UI surfaces (U8/U9/U10), all 6 use cases (U1 seed + Task I smoke). ✓
- **Contract integrity:** every unit imports `lib/types.ts` + `lib/db/schema.ts` from Phase 0 and edits only its own directory; `vercel.json` owned solely by U7. ✓
- **Pure-vs-impure split:** brain, state machine, scorecard, report, prompts are pure and TDD'd; network/DB/UI verified by smoke. ✓
