# Case Summary Layer — Design

**Date:** 2026-06-21
**Status:** Approved → implementing

## Problem

A case is resolved through a sequence of phone calls and actions. Today the only
rolled-up view is `finalReport`, built **once at close** from the action log
(`lib/core/report.ts`). There is no running, evolving summary of "where this case
stands right now" that refreshes after each call/action — useful both to a
human operator (glance) and to the agent itself (context for the next call).

## Consumers (both)

- **Human operator** — a glanceable narrative + structured facts on the
  dashboard, instead of reading the whole action log / transcripts.
- **Agent (next call)** — the running narrative is injected into the next
  outbound call's prompt so each follow-up call knows what prior calls learned.

## Approach — hybrid, two layers

A summary is a **render of durable history**, not a lossy fold. The append-only
`actions` log + each call's `extraction` already hold "all information so far",
so the summary re-derives from them every time (no drift) rather than
overwriting its own previous output.

### Layer 1 — structured state (source of truth, deterministic)

`deriveSummary(input): CaseSummary` — pure function in `lib/core/summary.ts`,
in the style of `report.ts`/`brain.ts`. Re-derived from raw history on every
update. Cheap, instant, fully unit-tested.

```ts
CaseSummary = {
  status, intent,
  currentCounterparty: { type, name } | null,
  registrationStatus: string | null,
  factsLearned: string[],     // confirmed MaLo, reference numbers, revealed values
  openQuestions: string[],    // missing fields + unresolved handoffs
  callsPlaced: number,
  lastOutcome: string | null, // latest call's diagnosis / next step
  nextAction: string | null,
}
```

### Layer 2 — narrative (derived, LLM with deterministic fallback)

`writeSummaryNarrative(summary): Promise<string>` in
`lib/core/summary-narrative.ts` — one `gpt-4o-mini` pass turning the structured
state into a short paragraph for the operator and the next-call prompt.
Regenerated **from the structured state** (never from the prior narrative), so a
bad sentence cannot corrupt state. `templateNarrative(summary): string` (pure,
in `summary.ts`) is the deterministic fallback used when the LLM call fails or
`OPENAI_API_KEY` is unset — the case flow never blocks on it.

## Storage — single snapshot

Three columns on `cases` (applied via `drizzle-kit push`):

```ts
summary: jsonb("summary"),
summaryNarrative: text("summary_narrative"),
summaryUpdatedAt: timestamp("summary_updated_at"),
```

No history table — the action log already is the timeline.

## Integration

`refreshSummary(caseId, { narrative })` in `lib/db/cases.ts`: loads the case via
`getCase`, runs `deriveSummary`, writes layer 1 + `summaryUpdatedAt`; if
`narrative` then also writes layer 2 (LLM → template fallback).

| Site | narrative? | why |
|---|---|---|
| `appendAction` | no | layer 1 always current; outcome may be unknown (placed_call) |
| `applyDecision` (end) | yes | outcome recorded / decision applied / close |
| `resolveCase` | yes | manual close |

`startCaseCall` injects `case.summaryNarrative` as `priorContext` into the next
call's prompt (`NomosCase.priorContext` → `nomosSystemPrompt`).

## Consumption (UI)

`CaseDetailPane` (dashboard) and the case detail page render `summaryNarrative`
at the top of the body with `factsLearned` / `openQuestions` as chips/lists.

## Testing

- `summary.test.ts` — pure `deriveSummary` + `templateNarrative`: empty case,
  single call, multi-call with handoff, fact accumulation, closed.
- LLM `writeSummaryNarrative` not unit-tested (network); its fallback path is.

## Out of scope (YAGNI)

History/snapshot table, per-update diffing, operator-editable summaries,
narrative streaming.
