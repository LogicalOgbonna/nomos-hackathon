# Nomos Voice Agent — Autonomous Case Clearing

**Date:** 2026-06-20
**Status:** Approved design, ready for implementation planning
**Context:** Nomos energy hackathon (https://github.com/nomos-energy/voice-agent)

---

## 1. Summary

An AI agent that clears stuck German energy-market cases by **making phone calls** — to
the grid operator (DSO), a supplier, or a meter operator — **never to the customer**. It
picks up a case, places a call, navigates the conversation in German, extracts the
outcome, **takes the resulting action**, and either closes the case with a written report
or escalates to a human.

The system is **two-sided**: we build both the Nomos calling agent *and* the
counterparty ("clerk") that answers, so the full loop is autonomous, repeatable, and
demoable on command — while still allowing a human (or the Nomos practice setup) on the
other end for authentic warmth testing.

**The moat is the call.** Priority is a call that a back-office clerk ("Helga, 54") is
happy to talk to, that reads long numbers back one digit at a time, and that walks away
with a *diagnosis plus a next step* — not just "okay danke." Everything else (DB, state
machine, orchestration) is the balanced supporting platform around that call.

---

## 2. Goals & non-goals

### Goals
- Place real outbound calls (Twilio) and run the whole German conversation autonomously.
- Always disclose "I am an AI" as the **first words** to a person (EU AI Act).
- Treat **MaLo digit-by-digit read-back** as a universal, scored sub-protocol on every call.
- Drive a case through a **state machine** with a finite **action vocabulary**, including
  the messy branches: callback-in-N-days, hand-off to another counterparty, escalate to human.
- **Auto-evaluate every call** in English (so a non-German-speaking operator can judge quality).
- Produce a **plain-language report** assembled from the ordered list of actions taken.

### Non-goals
- We never call or contact the customer (email hand-off is a flagged action, not in scope to build the email agent).
- No real EDIFACT/MaKo integration — registration/onboarding is modeled as state we can flip.
- Not multi-region — one DSO conceptually, though modeled as a table.

---

## 3. Architecture & stack

- **Next.js** (App Router) deployed on **Vercel** (free tier). All server logic is API
  routes + Vercel Cron — no long-running process, because ElevenLabs runs the call and
  webhooks us back.
- **Voice: ElevenLabs Conversational AI** with a **custom OpenAI LLM key**. ElevenLabs
  handles STT + TTS + turn-taking + IVR/DTMF and dials out through Twilio. We trigger calls
  via API and receive transcript + analysis via webhook.
  - Rationale: best German voices (serves the Helga test), fits Vercel (no WebSocket server
    needed), and is exactly what the hackathon provides credits for.
  - Rejected: Twilio ConversationRelay + our own LLM loop — needs a persistent WebSocket
    host, doesn't fit Vercel serverless, weaker default voices.
- **LLM:** OpenAI (`gpt-4o` for call reasoning vs `gpt-4o-mini` for lower latency — tuned
  during build). Billed to our OpenAI credit, *separate* from ElevenLabs voice units.
- **DB:** Postgres (Neon / Vercel Postgres) via an ORM (Drizzle or Prisma — decided in plan).

### Cost model (two independent buckets)
- **Voice → ElevenLabs units** (~1,000 units/min). 100k units ≈ 100–150 min.
- **LLM → OpenAI credit** (a few cents per 2-min call; not the bottleneck).
- **AI-vs-AI burns ~2× voice units** (both legs consume). Runway: ~25–35 full auto loops,
  or ~50–75 calls against a human clerk. Use the AI clerk for building/demoing the loop;
  use a human clerk for prosody tuning and the real Helga test.

---

## 4. Telephony: the two-sided call model

Only **two phone numbers** (cost control):

1. **Nomos number** — the `from` number the calling agent dials out from.
2. **Counterparty number** — a single inbound number that **persona-switches** to be the
   DSO, a supplier, or a meter operator depending on the case.

### Persona switching (ElevenLabs Twilio personalization webhook)
1. We place the outbound Nomos call and record the active call's intended
   `receiver` (DSO | supplier | meter operator) + `case` + per-counterparty ground-truth.
2. During the ring, ElevenLabs calls our **personalization webhook** with
   `caller_id, called_number, agent_id, call_sid`. We correlate to the pending call and
   return `dynamic_variables` + `overrides` (full system-prompt replacement) for the right
   persona, seeded with that case's answer key.
3. The clerk agent answers *as* that entity, knowing what's really wrong.

Sequential demo calls (one active call at a time) make the correlation rock-solid. The
Nomos agent dials whatever sits in the case's `counterparty_phone`, so the *same* caller
can be pointed at our AI clerk (autonomous demo) or a human/real number (Helga test).

### The clerk's ground-truth
`Case.ground_truth` is **keyed by counterparty**, so a multi-leg case reveals a different
piece at each desk:
```
ground_truth: {
  dso:            { requires: "...", reveals: "...", directs_to: "meter_operator" | null },
  meter_operator: { requires: "...", reveals: "...", directs_to: null }
}
```

---

## 5. Data model

### World entities
```
Supplier        id, name, phone, is_self            # Nomos is_self=true; ENPAL etc. false
DSO             id, name, phone, ivr_menu           # grid operator (reached THROUGH the MaLo)
MeterOperator   id, name, phone                     # Messstellenbetreiber
MarketLocation  id(11-digit), address, dso_id       # MaLo — the delivery point / "case number"
Meter           meter_number, malo_id, meter_operator_id,
                status                               # active | removed(ausgebaut) | construction
Customer        id, name, email, address,
                billing_address,                     # Rechnungsadresse, may differ from address
                supplier_id,                         # current supplier (switchable)
                malo_id                              # delivery point → reaches DSO + meter
```
- Supplier is switchable (`customer.supplier_id`); **DSO is not** — reached via `malo.dso_id`.
- `Meter.status` makes the "meter removed → MaLo dead" branch real data, not prose.

### Work + history
```
Case      id, customer_id, intent, source, title, priority, status,
          current_counterparty_type/_id,            # who we call NEXT
          ground_truth,                              # answer key, keyed by counterparty
          registration_status, missing_fields[],     # for onboarding/retrigger cases
          final_report, next_action,
          created_at, updated_at, closed_at

Call      id, case_id, counterparty_type/_id, to_number, from_number,
          elevenlabs_conversation_id, twilio_call_sid, status,
          transcript_de, transcript_en,
          extraction,        # {diagnosis, next_step, malo_confirmed, reference_number,
                             #  readback_correct, hands_off_to, needs_callback, ...}
          scorecard,         # objective + LLM-judge, auto on completion
          note, recording_url, created_at, ended_at

Reminder  id, case_id, due_at, reason, context, status, from_call_id

Action    id, case_id, seq, type, description, from_call_id, result, actor, created_at
```

- `Case n—1 Customer` · `Case 1—many Call` · `Case 1—many Reminder` · `Case 1—many Action`.

### Intents (case types)
`supplier_change` · `contract_termination` · `grid_fee_reduction` · `solar_feedin` ·
`missing_info` (e.g. billing blocked) · `registration_failure` (onboarding).
`source` = `customer` | `system`.

---

## 6. The Action log (resolution trail = report spine)

Every deliberate step the agent takes is one ordered `Action` row. The `final_report` is
assembled from this list. Action vocabulary:

| `type` | When | Example description |
|---|---|---|
| `placed_call` | Dials a counterparty | "Called DSO (Bayern Werknetz) re: stuck Anmeldung" |
| `recorded_outcome` | Stores the diagnosis after a call | "DSO: meter removed 18.05, MaLo dead" |
| `updated_record` | Writes data back | "Updated billing address to Musterstraße 4" |
| `retriggered_registration` | Restarts onboarding | "Re-queued Netzanmeldung; status → resubmitted" |
| `created_reminder` | Callback later | "Set 7-day reminder — DSO needs processing time" |
| `handed_off_to_email_agent` | Customer must be contacted | "Flagged: needs new Anlage; routed to email agent" |
| `escalated_to_human` | Agent stuck | "Single-digit MaLo mismatch — needs human review" |
| `closed_case` | Resolved | "Closed: correct MaLo confirmed, registration resubmitted" |

---

## 7. State machine + orchestration brain

### States
`open → calling → processing → { calling (again) | waiting | needs_human | closed }`

- **open** — picked up (manual "Start" or auto-worker).
- **calling** — "calling right now": dialing + on the call.
- **processing** — call ended; recording outcome + taking the action (brief).
- **waiting** — a reminder is pending (callback-in-N-days); cron re-enters `calling`.
- **needs_human** — escalated.
- **closed** — resolved, report written.

Everything loops through `calling` until the brain closes or escalates.

### The brain (after every call)
On call end: ElevenLabs webhook → extraction + auto-scorecard → an **LLM with structured
output** reads `{case context, intent, what the clerk revealed}` and emits:
```json
{
  "action_type": "place_followup_call | update_record | retrigger_registration
                  | create_reminder | handoff_email | escalate_human | close",
  "params": { },
  "rationale": "DSO said the data sits with the meter operator",
  "next_state": "calling | waiting | needs_human | closed"
}
```
The executor writes one `Action`, mutates the DB, transitions state, and loops back into
`calling` if the action is another call. **Every decision = one Action + one transition.**

> The brain's `action_type` (a decision verb) maps onto the Action-log `type` (Section 6,
> past-tense record): `place_followup_call` → `placed_call`, `update_record` →
> `updated_record`, `retrigger_registration` → `retriggered_registration`,
> `create_reminder` → `created_reminder`, `handoff_email` → `handed_off_to_email_agent`,
> `escalate_human` → `escalated_to_human`, `close` → `closed_case`.

### Branch → decision
| Clerk reveals | `action_type` | `next_state` |
|---|---|---|
| Diagnosis + clear next step | `update_record` → `close` | closed |
| "That's with the meter operator" | `place_followup_call` (switch counterparty) | calling |
| "Call back in 7 days" | `create_reminder` | waiting |
| Single-digit mismatch / can't resolve | `escalate_human` | needs_human |
| Meter removed → customer must be contacted | `handoff_email` → `close` | closed |

### Triggers (all serverless)
- **Start a case** → user click / auto-worker → `open → calling`.
- **Call ends** → ElevenLabs webhook → extract + score + brain + act.
- **Reminder due** → **Vercel Cron** sweeps `due_at <= now` → re-enters `calling` with context.
- **Demo affordance:** time-compression / "fire now" toggle to trigger a far-out reminder on stage.

---

## 8. The call sub-protocol (the moat)

Standing rules on **every** call, scored against the seeded answer key:

1. **AI disclosure as the very first utterance.**
2. **Proactively offer the four facts:** delivery address, MaLo, when the registration was
   sent, requested start date (the light identity gate — no password).
3. **MaLo read-back, bidirectional, digit by digit:**
   - Agent → clerk: spell the 11-digit MaLo we hold (provide identity).
   - Clerk → agent: repeat back any corrected MaLo / Vorgangsnummer the clerk spells.
4. **Win condition:** leave with a **diagnosis + a next step**. "Okay danke" with neither = fail.
5. German, polite, brisk (~2 min), professional register.

---

## 9. Auto-evaluation (Call Review)

Because we own both sides, we hold the **answer key** → objective grading, no German needed.

A **Call Review** screen, auto-populated on call completion:
1. **Side-by-side transcript:** German ↔ auto English translation.
2. **Objective scorecard** vs the seeded answer key: AI-disclosed-first? right diagnosis?
   right next step? MaLo read back correctly (both directions)? diagnosis **and** next step
   (not just "danke")?
3. **LLM judge** (English output) for the subjective layer: warmth / "Helga score,"
   naturalness of the German, register, talked-over-clerk, pacing.
4. **Audio playback** for prosody spot-checks (the one place a human ear helps).
5. **ElevenLabs native analysis** (summary, sentiment, evaluation criteria) layered in.

Every call is scored **automatically** so the case board shows pass/fail at a glance.

---

## 10. Worked use cases (end-to-end)

**UC-1 — Billing blocked, wrong billing address** (`missing_info`, `system`)
```
open → CALLING(DSO): offer address + spell MaLo digit-by-digit → DSO confirms identity →
       DSO reads back correct billing address
     → PROCESSING: brain → update_record(billing_address)
     → CLOSED: report
Actions: placed_call(DSO) → recorded_outcome → updated_record(billing address) → closed_case
```

**UC-2 — Onboarding failed, missing field lives at the DSO** (`registration_failure`, `system`)
```
open → CALLING(DSO): identify via MaLo → DSO provides the missing field
     → PROCESSING: brain → update_record(missing field) → retrigger_registration
     → CLOSED: report ("registration resubmitted")
Actions: placed_call(DSO) → recorded_outcome → updated_record → retriggered_registration → closed_case
```

**UC-3 — Wrong MaLo / MaLo-Ident** (multi-step, `registration_failure`)
```
open → CALLING(DSO): address ambiguous → agent supplies meter number → clerk reads
       correct MaLo → agent reads it back digit-by-digit
     → PROCESSING: brain → update_record(malo) → retrigger_registration → CLOSED
```

**UC-4 — Meter removed (Baustromzähler)** (`registration_failure`)
```
open → CALLING(DSO): clerk reveals meter removed 18.05, MaLo dead
     → PROCESSING: brain → handoff_email (customer needs new Anlage) → CLOSED
```

**UC-5 — Callback in 7 days** (silent registration, `registration_failure`)
```
open → CALLING(DSO): "received but unprocessed, call back in 7 days, Vorgangsnummer KL2026…"
     → PROCESSING: brain → create_reminder(context) → WAITING
     → (cron fires) → CALLING(DSO) with prior context → … → CLOSED
```

**UC-6 — Info is with another entity** (hand-off across desks)
```
open → CALLING(DSO): "that's with the meter operator"
     → PROCESSING: brain → place_followup_call(switch to meter_operator) → CALLING(meter op)
     → meter op reveals the data → update_record → CLOSED
```

---

## 11. UI surfaces (demo-facing)

- **Case board** — cases grouped by state; each shows intent, counterparty, scorecard
  pass/fail, and the live-growing action list.
- **Case detail** — header, ordered Action timeline, calls, reminders, final report.
- **Call Review** — Section 9.
- **Entities admin** — manage suppliers / DSOs / meter operators / customers / MaLos /
  meters; seed cases + ground-truth.
- **Demo controls** — "Start case," "fire reminder now," counterparty number toggle
  (AI clerk vs human).

---

## 12. Open items for the implementation plan
- ORM choice (Drizzle vs Prisma) and Postgres host (Neon vs Vercel Postgres).
- OpenAI model per surface (call reasoning vs extraction vs judge vs translation).
- Exact ElevenLabs agent configs (two agents: Nomos caller, counterparty clerk) and the
  personalization-webhook contract.
- Webhook security (Twilio/ElevenLabs signature validation).
- Seed data: the fixtures (CASE-A/B/C) plus our UC-1/UC-2 billing + onboarding cases.
