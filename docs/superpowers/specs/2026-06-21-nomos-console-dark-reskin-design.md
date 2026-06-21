# Nomos Console — Dark Reskin (Dashboard + Cases)

**Date:** 2026-06-21
**Status:** Approved design, pending implementation plan
**Source design:** `Nomos.tsx` prototype (self-contained dark "console" port)

## Goal

Rebuild the app's UI to match the dark "Nomos console" design prototype, driven
entirely by real data. The prototype is a single self-contained component with
its own nav rail, header, and six screens over mock data; this design adapts its
**visual language** onto the app's existing Next.js routing + Drizzle data layer.

## Decisions (locked during brainstorming)

1. **Whole-app dark reskin** — replace the app shell (`AppLayout`) with the
   prototype's dark nav rail + header, adopt the dark theme globally. Dashboard
   and cases are fully rebuilt; settings/admin inherit the dark chrome.
2. **Keep Next.js routing** — the prototype is the *design target*, not the
   literal implementation. Each prototype screen maps to its real route page.
   URLs, deep-linking, server data fetching, and the existing detail pages stay.
3. **Real data only** — everything renders from `/api/dashboard` + `/api/cases`
   (+ existing detail endpoints). Prototype copy with no DB source (German
   `titleDe` subtitles, hand-written descriptions, sample transcript notes) is
   **dropped**, replaced by clean empty states. No fabricated content.
4. **Tailwind tokens, not `sx()`** — express the dark theme as Tailwind/CSS
   tokens and rebuild components with utility classes. The prototype's inline
   `sx()` string styling is *not* ported.

## Out of scope (YAGNI)

- `Take over` / `Resolve` / `Reminder` action buttons — no backend endpoints
  exist. Rendered visual-only. The existing **Start case** action stays
  functional (it already places the outbound call).
- Search box in the header — visual placeholder only (no search backend).
- Any refactor of the voice/brain/eval layers.

---

## 1. Theme tokens

Redefine the palette so the whole app goes dark, reusing existing semantic token
names where they map and adding the prototype's extras.

`tailwind.config.ts` `colors` + `globals.css`:

| Token | Old (light) | New (dark) | Prototype var |
|---|---|---|---|
| `paper` | `#fafaf8` | `#000000` | `--bg` |
| `ink` | `#0a0a0a` | `#F4F5F6` | `--t1` |
| `hairline` | rgba black 12% | `#1A1C21` | `--line` |
| `voltage` | `#2bee4b` | `#C6F24A` | `--lime` |
| `escalate` | `#e42b0c` | `#F26A4F` | `--red` |
| `panel` *(new)* | — | `#0B0C0E` | `--panel` |
| `raised` *(new)* | — | `#111317` | `--raised` |
| `line2` *(new)* | — | `#272A31` | `--line2` |
| `ink-dim` *(new)* | — | `#9CA1A8` | `--t2` |
| `ink-faint` *(new)* | — | `#5E636B` | `--t3` |
| `amber` *(new)* | — | `#F2B23D` | `--amber` |
| `blue` *(new)* | — | `#6FA6D6` | `--blue` |
| `green` *(new)* | — | `#5FB98A` | `--green` |

- `globals.css`: `--paper`/`--ink` updated; `body` background flips to dark.
- Most existing components already use `bg-paper`/`text-ink`/`border-hairline`/
  `text-voltage` and invert automatically. Components hardcoding `neutral-*`,
  `emerald-*`, `white`, `red-600` (CaseCard, case/call detail pages, Scorecard,
  StatusBadge) are swapped to tokens as part of the reskin.
- **Fonts** (`lib/fonts.ts`): keep Inter (`--font-body`, UI) + Space Grotesk
  (`--font-display`). Replace GeistMono in the `mono` slot with **JetBrains
  Mono** (`next/font/google`) — the prototype leans heavily on mono for IDs and
  data. `tailwind.config` `fontFamily.mono` keeps pointing at the mono CSS var.

## 2. App shell — `AppLayout` rebuilt

`app/(app)/layout.tsx` becomes the dark shell.

- **Left nav rail** (66px, `bg-panel`, right hairline): Nomos logo mark; vertical
  icon nav — Dashboard `/`, Cases `/cases`, Calls `/calls` *(new index)*,
  Settings `/settings`; lime active-route left border (3px); `OP` avatar pinned
  to the bottom. Active state via `usePathname` (extend existing
  `components/ui/NavLink.tsx` or a new `NavRailItem`).
- **Top header** (54px, bottom hairline): `NOMOS` wordmark · `LIVE` dot + live
  clock · search placeholder (visual) · right KPI strip (`res` / `helga` /
  `readbk`). Clock + KPIs live in a **client component** (`ShellStatus`) that
  polls `/api/dashboard` every 4s and reads `kpis`.
- Inline SVG icons from the prototype are extracted into a small
  `components/ui/icons.tsx` module (Dashboard/Cases/Calls/Settings/bolt/clock/
  search/play), rendered as React components with Tailwind sizing.

### New `/calls` index page

The prototype has a Calls screen but the app has no `/calls` index (only
`/calls/[id]`). Add `app/(app)/calls/page.tsx` rendering the prototype's "Recent
calls" list from `/api/dashboard` `recentCalls`, rows linking to `/calls/[id]`.

## 3. Dashboard page (`/`)

Replace the current stacked `DashboardClient` cards with the prototype's
three-column grid: **queues rail (212px) · "Needs human" list (1fr) · detail
pane (460px)**.

- **Queues rail:** counts per queue (Needs human / Calling / Waiting / Closed /
  All cases), per-counterparty tallies, and a "Fleet today" KPI box. Requires
  extending `/api/dashboard` to also return `queues` counts and `counterparties`
  tallies — cheap derivations over the already-loaded `allCases`. No schema
  changes.
- **Case list:** `needsHuman` cases (oldest-first). Each row: id · intent ·
  counterparty · Helga · attempts · last-activity. Row click sets selected-case
  client state. *(Requires `/api/dashboard` `needsHuman` to carry more than
  `{id,title}` — add `intent`, `currentCounterpartyType`, `createdAt`, and a
  latest-scorecard summary so the list renders without N fetches.)*
- **Detail pane:** for the selected case — counterparty, action timeline, calls.
  Lazy-fetches `/api/cases/[id]` on selection (endpoint exists). "Open full case
  ↗" → `/cases/[id]`; call rows → `/calls/[id]`. Empty states for no calls / no
  timeline / no report.
- Polls `/api/dashboard` every 4s (existing pattern in `DashboardClient`).
- The current sticky page `<header>` in `app/(app)/page.tsx` is removed — the
  status now lives in the shell header.

## 4. Cases board (`/cases`)

Six lanes mapped 1:1 to `CASE_STATES`
(`open · calling · processing · waiting · needs_human · closed`):

- Each lane = column with header (dot + name + count) and case cards. Card:
  id · status glyph · intent · mini-pips (latest scorecard) · lane meta. Empty
  lanes render the dashed placeholder.
- **Footer context bar:** selected card's id/intent/status/title + "Open call
  review" / "Open case ↗" buttons. Selection is client state; cards also link
  through to `/cases/[id]`.
- Data from `/api/cases` (already returns cases + nested calls w/ scorecards).
  Lane bucketing + pips derived client-side. Page becomes a client component (or
  a server shell wrapping a `CasesBoardClient`) to hold selection state.

## 5. Detail pages restyled

Visual-only conversion to the prototype's dark case/call screens; existing
real-data fetches unchanged.

- `app/(app)/cases/[id]/page.tsx`: dark header (id/intent/status, title), action
  timeline, calls + reminders sidebar, final-report block. Swap all
  `neutral-*`/`emerald-*` to tokens.
- `app/(app)/calls/[id]/page.tsx`: dark scorecard column, summary card, transcript.
  Reuse `Scorecard` / `TranscriptColumns` / `AudioPlayer` with token updates.

## 6. Shared derivation helpers

`lib/ui/derive.ts` — pure, unit-testable functions (avoid duplicating mapping):

- `pipsFromScorecard(scorecard): Pip[]` — `[D,R,Dx,N]` from `disclosedAiFirst` /
  `maloReadbackCorrect` / `hasDiagnosis` / `hasNextStep`. Returns "unscored" when
  scorecard is null.
- `helgaDisplay(scorecard): { value: string; color: token }` — value + color band
  (≥7 green, ≥5 amber, else red; `—` when null).
- `callOutcome(scorecard): "cleared" | "escalated"` — `winCondition`-based.
- `laneFor(status): CaseState` and queue/counterparty tally builders.

Co-locate a `derive.test.ts` (the repo already uses `*.test.ts` with the test
runner — see `lib/dashboard/kpis.test.ts`).

---

## Components touched / added

**Rebuilt:** `app/(app)/layout.tsx`, `app/(app)/page.tsx`,
`components/dashboard/DashboardClient.tsx`, `app/(app)/cases/page.tsx`,
`components/case/CaseCard.tsx`.

**Restyled (tokens):** `app/(app)/cases/[id]/page.tsx`,
`app/(app)/calls/[id]/page.tsx`, `components/case/StatusBadge.tsx`,
`components/case/ActionTimeline.tsx`, `components/call/Scorecard.tsx`,
`components/call/TranscriptColumns.tsx`, `components/ui/*` as needed.

**New:** `components/ui/icons.tsx`, `components/shell/NavRail.tsx`,
`components/shell/ShellHeader.tsx` (+ `ShellStatus` client),
`components/dashboard/QueuesRail.tsx`, `NeedsHumanList.tsx`, `CaseDetailPane.tsx`,
`components/cases/CasesBoardClient.tsx`, `components/cases/CaseLaneCard.tsx`,
`app/(app)/calls/page.tsx`, `lib/ui/derive.ts` (+ test).

**API extended:** `app/api/dashboard/route.ts` — add `queues`,
`counterparties`, and richer `needsHuman` fields (intent, counterparty,
createdAt, latest scorecard summary).

**Config:** `tailwind.config.ts` (colors), `app/globals.css` (vars + body),
`lib/fonts.ts` (JetBrains Mono).

## Testing

- Unit tests for `lib/ui/derive.ts` (pips, helga band, outcome, lane mapping,
  tallies) following the existing `*.test.ts` convention.
- Manual verification with a seeded DB: dashboard 3-column renders, selection
  loads the detail pane, cases board buckets correctly, detail pages dark,
  empty states when data is missing, `/calls` index lists recent calls.
- `npm run build` / typecheck clean; no remaining `neutral-*`/`emerald-*`
  hardcodes in reskinned files.

## Risks

- **Empty/seed data:** layouts must hold up with zero cases. Every list/pane has
  an explicit empty state.
- **API extension:** dashboard route changes are additive; existing fields stay
  so nothing else breaks.
- **Token sweep:** components with hardcoded colors won't auto-invert; the
  reskin must catch them (grep for `neutral-`, `emerald-`, `red-6`, `white`,
  `bg-neutral`).
