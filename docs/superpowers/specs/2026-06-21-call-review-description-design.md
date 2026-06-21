# Call Review page — richer description

**Date:** 2026-06-21
**Status:** Approved, ready for implementation
**Route:** `/calls/[id]` (`app/(app)/calls/[id]/page.tsx`)

## Problem

The call review page shows the raw transcript, the evaluation scorecard, and a
recording player — but never states, in plain terms, **what the call achieved**
or **where it sits**. The call row already stores an `extraction` object (the
agent's structured outcome) and foreign keys to the case, customer, and
counterparty, none of which are surfaced. The page dead-ends: there's no link
back to the case.

## Audience & goal

Serves both readers equally (operator triage + quality review): a complete
record. Outcome summary up top, evaluation in the middle, transcript + recording
as evidence at the bottom.

## Design

Read-only review page. **No new actions** on this page (Take over / Call now /
Resolve stay on the case + dashboard views).

### 1. Context header

Replaces the current thin header.

- Keep: title ("Call Review"), call ID (mono), status pill.
- Add a metadata row beneath it:
  - `← Back to case` linking to `/cases/[caseId]` with the case **title**.
  - **Customer:** `name` ↗ linking to `/customers/[customerId]` (voltage link,
    matching `CaseDetailPane`). Hidden if no customer.
  - Counterparty: **name** (`type`), number dialed (`toNumber`), timestamp
    (`createdAt`), and **duration** = `endedAt − createdAt`. When `endedAt` is
    null, show "in progress" (or "—" if both missing).
- Cross-links use the same voltage styling already used on the dashboard pane.

### 2. Outcome band (new — headline addition)

Full-width section above the existing two-column grid.

- **Verdict badge**: from `scorecard.winCondition` (or `extraction`) →
  "Cleared ✓" (green) / "Escalated ✗" (escalate). When unscored, no badge.
- **Full extraction grid** — every field, `—` when null:
  - Text fields: Diagnosis, Next step, MaLo confirmed, Reference #,
    Revealed value.
  - Boolean checks (✓/✗): Readback correct, Disclosed AI first.
  - Derived/enum: Handed off to (`handsOffTo`), Callback in N days
    (`needsCallback.days`).
- **Empty state** when `extraction` is null: "No outcome extracted yet — the
  call hasn't completed."

### 3. Evidence (kept)

The existing layout is unchanged:

- Optional `note` callout (kept, above the grid).
- Two-column grid: left = Transcript (DE/EN via `TranscriptColumns`); right
  sidebar = objective `Scorecard` + Helga judge, then `Recording` (`AudioPlayer`).

## Data / API

- `extraction` already lives on the call row (`calls.extraction`, typed
  `Extraction` in `lib/types.ts`) — just return and render it.
- Add a `getCall(id)` helper in `lib/db/cases.ts`, mirroring `getCase()`. It
  returns the call row plus joined context:
  - `case: { id, title, status } | null` (via `calls.caseId`).
  - `customer: { id, name } | null` (case → `customerId` → `users`).
  - `counterparty: { type, name, phone } | null` resolved from
    `counterpartyType` + `counterpartyId` using the existing
    `resolveCounterparty` helper (dso / supplier / meter_operator tables).
- `GET /api/calls/[id]` switches from a raw `calls` select to `getCall(id)`
  (404 when null), so the response gains `case`, `customer`, `counterparty`
  alongside the existing fields.

## Components

- **New:** `components/call/OutcomeSummary.tsx` — verdict badge + extraction
  grid + empty state. Props: `extraction: Extraction | null`,
  `winCondition: boolean | null`.
- **New (or inline in page):** context-header block rendering the metadata row.
  Small enough to live inline in the page; extract only if it grows.
- **Unchanged:** `TranscriptColumns`, `Scorecard`, `AudioPlayer`.
- Update the page's local `CallReview` interface to include `extraction`,
  `case`, `customer`, `counterparty`.

## Out of scope

- Any write actions on the call page.
- Transcript/scorecard/recording behavior changes.
- Real-time updates (page is `force-dynamic`, fetched on load).
