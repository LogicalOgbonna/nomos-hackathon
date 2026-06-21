# UI Rethink — Design Language, Settings & Dashboard

**Date:** 2026-06-21
**Status:** Approved design, ready for implementation plan
**Scope:** A focused UI/UX overhaul of the Nomos case-clearing app: a shared design
language, a real Settings management surface (CRUD), and a from-scratch Dashboard.
Builds on the system in `2026-06-20-nomos-voice-agent-case-clearing-design.md`.

---

## 1. Goals & non-goals

**Goals**
- Excellent, smooth, sleek, user-friendly UX across the app.
- Turn the read-only "Admin" page into a real **Settings** surface: create, edit,
  delete Suppliers, DSOs, Meter Operators, and Users — with the relationships the
  operator actually thinks in (supplier↔DSO, user→supplier→inherited DSO).
- A **total rethink of the dashboard** as a hybrid command center that makes the
  autonomous call loop legible and trustworthy at a glance — and demos beautifully.
- One consistent visual language applied everywhere (incl. the existing Cases board
  and Call Review).

**Non-goals (YAGNI)**
- No authentication / login / operator accounts. "Users" are end-customer **records**,
  not people who log in. (Confirmed: Q1 → A.)
- No charting library / historical time-series warehouse. KPIs are computed from
  current DB state; "trend" arrows are lightweight, not a full analytics pipeline.
- No new telephony, brain, or eval logic. This is a presentation + entity-management
  layer over the existing backend.

---

## 2. Design language

Evolution of the existing monochrome editorial base, not a reinvention. Informed by
three references the user supplied (Wiza, Orderful, NewForm) whose shared DNA is:
monochrome canvas + exactly one saturated accent used as punctuation, tight confident
typography, small radius, minimal shadow, information-dense but calm.

**Foundation**
- **Canvas** `#fafaf8` (paper) · **Ink** `#0a0a0a` — unchanged.
- **Accent — "Voltage" `#2bee4b`** (electric lime-green). Used as *punctuation only*:
  live-call pulse, primary buttons, active nav item, the one KPI to highlight
  (readback accuracy), focus rings. Never as a fill across large areas.
- **Escalation red** `#e42b0c` — reserved strictly for `needs_human` / alerts, so
  escalation always reads as urgent regardless of the accent.
- **Borders:** hairline, `#0a0a0a` at 10–14% opacity. Replace the current full-black
  table grids.
- **Radius:** 10px cards · 8px controls · full-pill tags/chips.
- **Shadow:** effectively none. One whisper-soft elevation reserved for popovers,
  modals, and the Settings drawer.
- **Spacing:** 8px base unit. Max content width ~1280px.

**Typography**
- **Display:** Space Grotesk — geometric grotesk, tight negative tracking on headlines
  and big numbers.
- **Body/UI:** Inter — 13–15px, weights 400/500/600, data-dense.
- **Numerics (mono):** Geist Mono (or JetBrains Mono) for **MaLo IDs, phone numbers,
  meter numbers, and all scorecard/KPI figures**. The digit-readback moat rendered as
  monospace digits; also makes IDs scannable.
- Fonts loaded via `next/font` (self-hosted, no external request, no layout shift).

**State color discipline**
- Case states (`open · calling · processing · waiting · needs_human · closed`) render
  as **monochrome pill chips** by default.
- `calling` carries the **Voltage** accent + a live pulse animation.
- `needs_human` carries **escalation red**.
- All other states are neutral ink-on-paper chips, differentiated by label + a small
  leading dot, not by a rainbow palette.

**Reusable primitives to build (so the look is consistent and components stay small):**
`Button` (primary/ghost/danger), `Chip`/`StatusPill`, `StatCard`, `DataTable`
(hairline rows, sortable header, empty state), `Drawer` (right-side form sheet),
`Modal`/`ConfirmDialog`, `Field` set (text, select, multi-select chips, toggle),
`SectionHeader`, `LivePulse`. Each is a focused unit with a clear prop contract.

---

## 3. Information architecture & navigation

App nav changes from `Cases · Admin` to:

```
Dashboard   (/)            ← new landing, the command center
Cases       (/cases)       ← existing kanban, re-skinned
Settings    (/settings)    ← renamed from /admin, now full CRUD
```

- `/admin` redirects to `/settings` (keep old links alive).
- The app shell (`app/(app)/layout.tsx`) is restyled: Voltage active-nav indicator,
  hairline borders, Space Grotesk wordmark.

---

## 4. Settings

### 4.1 Data-model changes

1. **Rename `customers` → `users`** (table + all references in `lib/db`, API, seed,
   fixtures, types). Same columns retained: `id`, `name`, `email`, `address`,
   `billingAddress`, `supplierId`, `maloId`.
2. **Add `users.status`**: one of `active · incomplete · needs_info · onboarding ·
   blocked`. Default `active`. An `incomplete`/`needs_info` user is the data-level
   representation of a failed onboarding.
3. **New join table `supplier_dsos`** (`supplierId` → suppliers, `dsoId` → dsos,
   composite PK) — supplier↔DSO many-to-many. A supplier links to the DSO regions it
   serves; a user's DSO selection is constrained to its supplier's set ("inheritance").
4. **MaLo / Meter / MeterOperator stay first-class tables** (unchanged) but are
   created/edited **inside the User form**, not as separate top-level management
   screens — except **Meter Operators**, which also get their own simple list (they're
   shared across meters and need to exist before a meter references one).

Delete semantics: **block deletion when dependents exist**, with a clear human message
(e.g. "Can't delete Nomos GmbH — 4 users and 2 cases reference it"). No silent cascade.
Where natural, offer a reassign path (e.g. move users to another supplier first).

### 4.2 Layout

`/settings` with a left sub-nav (segmented on mobile):

```
Settings
├─ Suppliers        name · phone · is_self · [DSO chips] · # users
├─ DSOs             name · phone · IVR menu · # suppliers
├─ Meter Operators  name · phone · # meters
└─ Users            name · status · supplier · DSO · MaLo
```

Each section: a `DataTable` (hairline rows, mono for IDs/phones, sortable, empty state)
+ an **"Add" button → right-side `Drawer` form**. Row hover reveals **edit / delete**.
Edit opens the same drawer pre-filled. Delete opens `ConfirmDialog` (or the block
message). Tables use **optimistic UI** so create/edit/delete feel instant.

### 4.3 Forms

- **Supplier:** name · phone · `is_self` toggle · **multi-select DSO chips** (regions
  served).
- **DSO:** name · phone · optional IVR menu rows (`{ digit, label }[]`).
- **Meter Operator:** name · phone.
- **User (the rich form):**
  - Identity: name · email · address · billing address.
  - Linkage: **supplier select** → **DSO select live-constrained to that supplier's
    DSOs** (the inheritance made literal) · **status** select.
  - **"Grid connection" nested block:** MaLo (11-digit, mono input, validated) + its
    address · Meter (number, meter-operator select, status: active/removed/construction).
    Saving the user upserts the MaLo + Meter rows.

### 4.4 Status → case bridge (user insight)

- A user saved as `incomplete` / `needs_info` shows a **status pill with a Voltage dot**.
- The drawer (and the pill) expose **"Create case from missing info"** → creates a
  `registration_failure` or `missing_info` case (source `system`) wired to that user,
  which an agent can then pick up. This is the failed-onboarding → autonomous-resolution
  loop, started from data.

### 4.5 API

Extend the existing route-handler pattern. CRUD per entity, Zod-validated against the
schema, returning the updated row(s):

```
/api/admin/suppliers          GET (list)  POST (create)
/api/admin/suppliers/[id]     PATCH       DELETE
/api/admin/dsos               GET  POST
/api/admin/dsos/[id]          PATCH  DELETE
/api/admin/meter-operators    GET  POST
/api/admin/meter-operators/[id] PATCH  DELETE
/api/admin/users              GET  POST   ← upserts nested MaLo + Meter
/api/admin/users/[id]         PATCH  DELETE
/api/admin/users/[id]/create-case   POST  ← status→case bridge
```

`GET /api/admin/entities` stays as the bulk read used by tables on first load.
Delete handlers enforce the dependency checks in 4.1. Repository functions live in
`lib/db/` alongside the existing `cases.ts` (e.g. split into `entities.ts`).

---

## 5. Dashboard (`/`)

Hybrid command center (Q3 → D), three vertical bands. Built to be the operator's
cockpit *and* a projector-ready demo of the autonomous loop.

### 5.1 Band 1 — Live / Alerts (the heartbeat)

- **Needs-human card (red):** count + the escalated cases, one click into each. Loudest
  element when non-zero; collapses to a calm "All clear" when zero.
- **Live-now card (Voltage pulse):** cases in `calling` right now — case id, which desk
  (DSO / supplier / meter operator), a running timer, and a **live transcript ticker**
  (latest line, German + English gloss). When idle: "No active calls" + a **Start a
  case** quick action.
- **Reminders-firing chip** with the demo **"fire now"** toggle (reuses the existing
  reminder fire path) so a 7-day callback can be triggered on stage in seconds.

### 5.2 Band 2 — KPI strip

5–6 `StatCard`s, big mono figures, micro trend arrow:
**Resolution rate · Avg Helga/scorecard · Digit-readback accuracy · Calls today ·
Avg time-to-close · Open cases.** Readback accuracy carries the Voltage highlight (the
moat). Figures computed from current DB state (cases, calls, scorecards) — no analytics
warehouse.

### 5.3 Band 3 — Recent calls / proof-of-quality

Each recent call as a `DataTable`-style row: case · desk · **four scorecard chips**
(AI disclosure / readback / diagnosis / next-step), green or amber, → **Call Review**.
English-only, no German needed to judge call quality.

### 5.4 Live feel

The page revalidates / polls every few seconds (client-side `fetch` on an interval, or
`router.refresh()` against a force-dynamic route) so Band 1 and the KPIs move on their
own — a case visibly slides `calling → resolved` while its scorecard fills in green.
Polling interval ~3–5s; pauses when the tab is hidden.

### 5.5 Data sources

- A new read endpoint `GET /api/dashboard` returns a single aggregated payload:
  `{ needsHuman[], live[], reminders[], kpis{}, recentCalls[] }` — one round trip per
  poll, computed from existing tables. Keeps the client simple and the polling cheap.

---

## 6. Cases page

Kept as the 6-column kanban, re-skinned to the new language: Voltage active/`calling`
state with pulse, hairline cards, mono IDs, monochrome status chips, red `needs_human`.
No structural change.

---

## 7. Affected files (orientation, not exhaustive)

- **Schema/data:** `lib/db/schema.ts` (rename, status, join table), `data/fixtures.ts`,
  `data/seed.ts`, `lib/types.ts`, `lib/db/cases.ts` (+ new `lib/db/entities.ts`).
- **Shell/nav:** `app/(app)/layout.tsx`, `app/globals.css` (tokens, fonts), `next/font`.
- **Settings:** `app/(app)/settings/*` (replaces `/admin`), rebuilt
  `components/admin/*` → `components/settings/*`, new CRUD API routes under
  `app/api/admin/*`.
- **Dashboard:** `app/(app)/page.tsx` (new landing) + `app/api/dashboard/route.ts` +
  `components/dashboard/*`.
- **Shared primitives:** `components/ui/*` (Button, Chip, StatCard, DataTable, Drawer,
  Modal, Field, LivePulse).
- **Cases re-skin:** `components/case/*`.

---

## 8. Open items deferred to the plan

- Exact KPI formulas (e.g. "resolution rate" = closed / (closed + open+waiting+
  needs_human) over what window) — define in the plan with the eval team's fields.
- Whether the live transcript ticker reads from a stored partial transcript or only
  appears post-call (depends on what ElevenLabs surfaces mid-call); fall back to
  "on call — Xs" if no live partials.
- Migration approach for the `customers → users` rename (Drizzle push vs generated
  migration) given existing seeded data.
- Multi-select DSO component: build vs. minimal in-house chip-select.
