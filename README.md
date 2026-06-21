# Nomos Voice Agent — Autonomous Case Clearing

An AI agent that clears stuck German energy-market cases by **placing phone calls** — to the
grid operator (DSO), a supplier, or a meter operator, **never the customer**. It picks up a
case, runs the whole German call autonomously (disclosing it's an AI, reading the 11-digit
**MaLo** back digit-by-digit), extracts the outcome, **takes the resulting action**, and
either closes the case with a written report or escalates to a human.

We build **both sides** of the call: the Nomos caller agent *and* a persona-switching
counterparty "clerk" agent seeded with each case's answer key — so the full loop is
autonomous, repeatable, and demoable on command, and every call is **auto-graded in English**.

> Design: `docs/superpowers/specs/2026-06-20-nomos-voice-agent-case-clearing-design.md`
> Plan:   `docs/superpowers/plans/2026-06-20-nomos-voice-agent-case-clearing.md`

---

## 🏆 Why this should win the ElevenLabs side track

The side challenge rewards the **best real use of ElevenLabs Conversational AI**. We
didn't bolt voice onto a chatbot — **voice is the product**. The whole company-in-a-box
runs on phone calls, and we lean on the parts of the ElevenLabs platform most teams
never touch.

**1. It places real outbound phone calls — autonomously, end to end.**
Not a webpage that talks. An agent that picks up a stuck case, dials a counterparty over
**ElevenLabs Conversational AI + native Twilio**, holds a full German conversation with
real-time turn-taking, hangs up, and is driven entirely by the platform's lifecycle: we
*trigger* the call from our backend and a **post-call webhook** delivers us the transcript
to act on. The hardest thing you can do with a voice agent — a live, two-party, outbound
call that *accomplishes a task* — is the thing we do on every click.

**2. We use the personalization webhook as a runtime persona engine.**
One counterparty phone number becomes the **DSO, the supplier, or the meter operator** on
the fly. The ElevenLabs **personalization webhook** (`/api/elevenlabs/personalization`)
returns the right clerk persona per call, seeded with that case's ground-truth answer key.
So we run **agent-vs-agent**, fully autonomous, repeatable on demand — and because we own
both sides, every call is **auto-graded**. That's the personalization webhook used as core
architecture, not a toggle.

**3. Per-call agent overrides — every call is uniquely configured.**
Each call ships a **system-prompt + first-message override** and dynamic variables from our
backend (`lib/voice/prompts.ts`): the German protocol, the customer's facts, the running
summary of what prior calls learned. The agent is reprogrammed for every conversation
without ever redeploying.

**4. The protocol is voice-native — it solves problems that only exist on the phone.**
- **EU AI Act disclosure as the literal first utterance** — *"Guten Tag, ich bin ein
  KI-Assistent im Auftrag von Nomos."* Compliance built into the voice, not a footnote.
- **Digit-by-digit MaLo read-back, bidirectional.** The 11-digit market location is spelled
  *"fünf – eins – zwei …"* and every number the clerk gives is read back and confirmed —
  because numbers-over-voice is *the* failure mode of phone agents, and we engineered it away.
- **Win condition enforced in-conversation:** the agent won't hang up on "okay, danke" — it
  pushes until it has a **diagnosis _and_ a concrete next step.**

**5. We measure the voice itself.** Every call is scored on a **"Helga score"** — an LLM judge
rating German naturalness, warmth, and whether the agent talked over the clerk — surfaced in
English on the Call Review screen alongside an objective scorecard. We treat call quality as a
first-class, measured metric, which is exactly what shipping an ElevenLabs-grade voice product
demands.

**In short:** real telephony, two live agents, runtime persona-switching, per-call overrides,
a voice-first protocol with regulatory compliance baked into the first word, and closed-loop
quality scoring of the speech — German-native, deployed on Vercel, 87 passing tests. This is
ElevenLabs Conversational AI used to the edge of what the platform can do.

---

## Stack

- **Next.js 15** (App Router) on **Vercel** — all server work is API routes + Vercel Cron.
- **ElevenLabs Conversational AI** with a **custom OpenAI LLM key** — handles STT/TTS/turn-taking,
  dials out through Twilio. We trigger calls and receive a webhook when they end.
- **OpenAI** (`gpt-4o-mini`) for extraction, English translation, and the LLM judge.
- **Drizzle ORM + Neon Postgres**. **Zod** for the shared contract. **Vitest** for the pure-logic core.

## How it works

```
Case (open) ──Start──▶ CALLING ──call ends (webhook)──▶ PROCESSING ──brain decides──▶
   { CALLING again (different desk) | WAITING (reminder) | NEEDS_HUMAN | CLOSED (report) }
```

- **Two phone numbers:** the Nomos `from` number and one counterparty number that
  **persona-switches** (DSO / supplier / meter operator) via the ElevenLabs *personalization
  webhook*, seeded per-call with the case's ground-truth.
- **The brain** (`lib/core/brain.ts`) maps a finished call's extraction to one **Action** + one
  state transition. The ordered Action log is the spine of the final report.
- **Auto-evaluation:** because we own both sides we hold the answer key, so each call is scored
  objectively (AI disclosed first? right diagnosis + next step? MaLo read back correctly?) plus
  an LLM "Helga score" for warmth — all surfaced in English on the Call Review screen.

## Project layout

```
app/(app)/cases        Case board + detail + action timeline   (UI)
app/(app)/calls/[id]   Call Review: DE↔EN transcript + scorecard (UI)
app/(app)/admin        Entity admin + demo controls             (UI)
app/api/cases          List / get / start a case
app/api/admin/entities World entities
app/api/elevenlabs/personalization   Clerk persona switch (inbound webhook)
app/api/elevenlabs/webhook           Call-end: extract→score→decide→act
app/api/calls/[id]     One call (transcript, scorecard)
app/api/cron/reminders Vercel Cron sweep + "fire now"
lib/core               State machine + brain + report (pure, unit-tested)
lib/voice              ElevenLabs client + German prompts + clerk persona
lib/eval               Extraction, translation, scorecard, judge
lib/db                 Drizzle schema + client + repository (lib/db/cases.ts)
lib/reminders.ts       Reminder create / due / fire
data/                  Seed: 5 fixture cases with ground-truth
lib/types.ts           The shared cross-module contract
```

## Getting started

```bash
npm install
cp .env.example .env        # then fill in the values below
npm run db:push             # create tables in your Neon database
npm run seed                # load the 5 fixture cases
npm run dev                 # http://localhost:3000  → redirects to /cases
```

### Required environment

| Var | Purpose |
|---|---|
| `DATABASE_URL` | Neon serverless Postgres connection string |
| `OPENAI_API_KEY` | extraction / translation / judge (and the ElevenLabs agent's custom LLM) |
| `ELEVENLABS_API_KEY` | ElevenLabs Conversational AI |
| `ELEVENLABS_NOMOS_AGENT_ID` | the Nomos caller agent |
| `ELEVENLABS_CLERK_AGENT_ID` | the counterparty clerk agent |
| `ELEVENLABS_PHONE_NUMBER_ID` | the outbound number id in ElevenLabs |
| `ELEVENLABS_CALLS_ENABLED` | `false` = dry-run (no real calls); `true` = place calls |
| `TWILIO_*` | account + the two numbers (managed via ElevenLabs) |
| `CRON_SECRET` | auth for the reminder cron route |
| `PUBLIC_URL` | base URL used to build webhook/relay URLs |

### ElevenLabs setup (the two agents)

1. **Nomos caller agent** — set its LLM to your **OpenAI key** (so reasoning bills to OpenAI,
   not your voice units). Its system prompt is sent per-call as an override from
   `lib/voice/prompts.ts`.
2. **Counterparty clerk agent** — point its **personalization webhook** at
   `${PUBLIC_URL}/api/elevenlabs/personalization`. On each inbound call it returns the right
   persona (DSO / supplier / meter operator) seeded with the case's ground-truth.
3. Point the agent's **post-call webhook** at `${PUBLIC_URL}/api/elevenlabs/webhook`.

## Demoing a case

1. Open `/cases`, pick a stuck case, click **Start case** → status goes to `CALLING`.
2. The Nomos agent calls the counterparty number; the clerk persona answers with the seeded
   truth; the agent reads the MaLo back digit-by-digit and gets the diagnosis + next step.
3. On hang-up the call-end webhook auto-runs extraction → scorecard → judge → the brain's
   decision → the action, moving the case to its next state.
4. Open the call from the case detail to see the **Call Review** (DE↔EN transcript + scorecard).
5. For the "call back in 7 days" branch, use **Fire due reminders now** in the admin DemoBar.

## Cost notes

Two independent buckets: **voice → ElevenLabs units** (~1k/min), **LLM → OpenAI**. AI-vs-AI
burns ~2× voice units (both legs), so use the AI clerk to build/demo the loop and a human clerk
for prosody tuning and the real "Helga test."

## Tests & build

```bash
npm test          # 87 pure-logic tests (state machine, brain, report, summary, prompts, persona, scorecard)
npm run typecheck # tsc --noEmit
npm run build     # production build (all routes compile DB-free)
```
