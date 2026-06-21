# Nomos Console — Dark Reskin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reskin the whole app to the dark "Nomos console" prototype, rebuilding the dashboard and cases board on real data while preserving Next.js routing.

**Architecture:** Express the prototype's dark palette as Tailwind/CSS tokens (no `sx()` inline strings). Replace the app shell (`AppLayout`) with a dark nav rail + header. Rebuild `/` (3-column dashboard) and `/cases` (6-lane board) from `/api/dashboard` + `/api/cases`. Extract reusable display logic into pure, tested helpers (`lib/ui/derive.ts`). Restyle the existing detail pages to tokens.

**Tech Stack:** Next.js App Router, React 19, Tailwind CSS, Drizzle ORM, Vitest, TypeScript.

**Spec:** `docs/superpowers/specs/2026-06-21-nomos-console-dark-reskin-design.md`

**Conventions:**
- Test runner: `npm test` (Vitest, `vitest run`). Watch: `npm run test:watch`.
- Typecheck: `npm run typecheck`. Build: `npm run build`.
- Tests live next to source as `*.test.ts` and import via `@/` alias.
- Palette token reference (used throughout):

| Token | Hex | Role |
|---|---|---|
| `paper` | `#000000` | app background |
| `ink` | `#F4F5F6` | primary text |
| `ink-dim` | `#9CA1A8` | secondary text |
| `ink-faint` | `#5E636B` | tertiary/labels |
| `hairline` | `#1A1C21` | default border |
| `line2` | `#272A31` | stronger border |
| `panel` | `#0B0C0E` | card/panel bg |
| `raised` | `#111317` | raised surface |
| `voltage` | `#C6F24A` | lime accent (active/live/pass) |
| `amber` | `#F2B23D` | warning / needs-human |
| `escalate` | `#F26A4F` | red / fail |
| `blue` | `#6FA6D6` | waiting |
| `green` | `#5FB98A` | success |

---

## Task 1: Theme tokens + fonts

**Files:**
- Modify: `tailwind.config.ts`
- Modify: `app/globals.css`
- Modify: `lib/fonts.ts`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Update Tailwind colors**

In `tailwind.config.ts`, replace the `colors` block inside `theme.extend` with:

```ts
      colors: {
        ink: "#F4F5F6",
        "ink-dim": "#9CA1A8",
        "ink-faint": "#5E636B",
        paper: "#000000",
        panel: "#0B0C0E",
        raised: "#111317",
        voltage: "#C6F24A",
        amber: "#F2B23D",
        escalate: "#F26A4F",
        blue: "#6FA6D6",
        green: "#5FB98A",
        hairline: "#1A1C21",
        line2: "#272A31",
      },
```

Also change `borderColor` default to dark:

```ts
      borderColor: { DEFAULT: "#1A1C21" },
```

- [ ] **Step 2: Update CSS variables + body**

In `app/globals.css`, replace the `:root` and `body` blocks with:

```css
:root {
  --paper: #000000;
  --ink: #F4F5F6;
}

body {
  background: var(--paper);
  color: var(--ink);
  font-family: var(--font-body), ui-sans-serif, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
```

- [ ] **Step 3: Add JetBrains Mono in the mono slot**

Replace `lib/fonts.ts` entirely with:

```ts
import { Space_Grotesk, Inter, JetBrains_Mono } from "next/font/google";

export const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const body = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono", // keep the var name so tailwind fontFamily.mono is unchanged
  display: "swap",
});
```

- [ ] **Step 4: Apply the mono variable in the root layout**

In `app/layout.tsx`, the `<html>` className already spreads `mono.variable`. JetBrains Mono now exposes `.variable === "--font-geist-mono"`, so no change is needed — but verify the className line reads:

```tsx
className={`${display.variable} ${body.variable} ${mono.variable}`}
```

- [ ] **Step 5: Verify build + typecheck**

Run: `npm run typecheck && npm run build`
Expected: PASS (no type errors; build completes). The app now renders dark.

- [ ] **Step 6: Commit**

```bash
git add tailwind.config.ts app/globals.css lib/fonts.ts app/layout.tsx
git commit -m "feat(theme): dark console palette tokens + JetBrains Mono"
```

---

## Task 2: Icon module

**Files:**
- Create: `components/ui/icons.tsx`

- [ ] **Step 1: Create the icon components**

Create `components/ui/icons.tsx`:

```tsx
import type { SVGProps } from "react";

function Svg({ size = 18, fill = "none", children, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconDashboard = (p: { size?: number }) => (
  <Svg size={p.size}>
    <rect x="3" y="3" width="7" height="9" rx="1" />
    <rect x="14" y="3" width="7" height="5" rx="1" />
    <rect x="14" y="12" width="7" height="9" rx="1" />
    <rect x="3" y="16" width="7" height="5" rx="1" />
  </Svg>
);

export const IconCases = (p: { size?: number }) => (
  <Svg size={p.size}>
    <path d="M3 8a2 2 0 0 1 2-2h3l2 2.4h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </Svg>
);

export const IconCalls = (p: { size?: number }) => (
  <Svg size={p.size}>
    <path d="M6 4h3l1.5 4-2 1.2a10 10 0 0 0 4.3 4.3L14 15.5l4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 4 6a2 2 0 0 1 2-2z" />
  </Svg>
);

export const IconSettings = (p: { size?: number }) => (
  <Svg size={p.size}>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 3v2.4M12 18.6V21M4.5 7.2l2 1.2M17.5 15.6l2 1.2M4.5 16.8l2-1.2M17.5 8.4l2-1.2" />
  </Svg>
);

export const IconBolt = (p: { size?: number }) => (
  <Svg size={p.size ?? 16}>
    <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
  </Svg>
);

export const IconClock = (p: { size?: number }) => (
  <Svg size={p.size ?? 15}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
);

export const IconSearch = (p: { size?: number }) => (
  <Svg size={p.size ?? 14}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Svg>
);
```

- [ ] **Step 2: Verify typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add components/ui/icons.tsx
git commit -m "feat(ui): inline SVG icon components for console shell"
```

---

## Task 3: Display derivation helpers (TDD)

**Files:**
- Create: `lib/ui/derive.ts`
- Test: `lib/ui/derive.test.ts`

- [ ] **Step 1: Write the failing test**

Create `lib/ui/derive.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { pipsFromScorecard, helgaDisplay, callOutcome, laneFor } from "@/lib/ui/derive";

const win = {
  disclosedAiFirst: true,
  hasDiagnosis: true,
  hasNextStep: true,
  maloReadbackCorrect: true,
  winCondition: true,
  helgaScore: 9,
  judgeNotes: null,
};
const partial = {
  disclosedAiFirst: true,
  hasDiagnosis: false,
  hasNextStep: false,
  maloReadbackCorrect: false,
  winCondition: false,
  helgaScore: 4,
  judgeNotes: null,
};

describe("pipsFromScorecard", () => {
  it("maps the four checks to D R Dx N", () => {
    const pips = pipsFromScorecard(win);
    expect(pips.map((p) => p.letter)).toEqual(["D", "R", "Dx", "N"]);
    expect(pips.every((p) => p.ok)).toBe(true);
  });
  it("marks unmet checks as not ok", () => {
    const pips = pipsFromScorecard(partial);
    expect(pips.map((p) => p.ok)).toEqual([true, false, false, false]);
  });
  it("returns null for an unscored call", () => {
    expect(pipsFromScorecard(null)).toBeNull();
  });
});

describe("helgaDisplay", () => {
  it("green band at >= 7", () => {
    expect(helgaDisplay(win)).toEqual({ value: "9", color: "green" });
  });
  it("red band below 5", () => {
    expect(helgaDisplay(partial)).toEqual({ value: "4", color: "escalate" });
  });
  it("amber band 5-6", () => {
    expect(helgaDisplay({ ...win, helgaScore: 6 })).toEqual({ value: "6", color: "amber" });
  });
  it("dash when null", () => {
    expect(helgaDisplay({ ...win, helgaScore: null })).toEqual({ value: "—", color: "ink-faint" });
    expect(helgaDisplay(null)).toEqual({ value: "—", color: "ink-faint" });
  });
});

describe("callOutcome", () => {
  it("cleared when winCondition", () => {
    expect(callOutcome(win)).toBe("cleared");
  });
  it("escalated otherwise", () => {
    expect(callOutcome(partial)).toBe("escalated");
    expect(callOutcome(null)).toBe("escalated");
  });
});

describe("laneFor", () => {
  it("passes known states through", () => {
    expect(laneFor("calling")).toBe("calling");
    expect(laneFor("needs_human")).toBe("needs_human");
  });
  it("falls back to open for unknown", () => {
    expect(laneFor("bogus")).toBe("open");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- derive`
Expected: FAIL ("Cannot find module '@/lib/ui/derive'").

- [ ] **Step 3: Implement the helpers**

Create `lib/ui/derive.ts`:

```ts
import { CASE_STATES, type CaseState, type Scorecard } from "@/lib/types";

export type ColorToken = "green" | "amber" | "escalate" | "ink-faint";
export type Pip = { letter: "D" | "R" | "Dx" | "N"; ok: boolean };

type ScorecardLike = Partial<Scorecard> | null | undefined;

/** D·R·Dx·N pips from a scorecard, or null when the call is unscored. */
export function pipsFromScorecard(sc: ScorecardLike): Pip[] | null {
  if (!sc) return null;
  return [
    { letter: "D", ok: Boolean(sc.disclosedAiFirst) },
    { letter: "R", ok: Boolean(sc.maloReadbackCorrect) },
    { letter: "Dx", ok: Boolean(sc.hasDiagnosis) },
    { letter: "N", ok: Boolean(sc.hasNextStep) },
  ];
}

/** Helga score with a colour band. >=7 green, 5-6 amber, <5 red, null -> dash. */
export function helgaDisplay(sc: ScorecardLike): { value: string; color: ColorToken } {
  const score = sc?.helgaScore;
  if (typeof score !== "number") return { value: "—", color: "ink-faint" };
  const color: ColorToken = score >= 7 ? "green" : score >= 5 ? "amber" : "escalate";
  return { value: String(score), color };
}

export function callOutcome(sc: ScorecardLike): "cleared" | "escalated" {
  return sc?.winCondition ? "cleared" : "escalated";
}

/** Normalise a status string to a known lane, defaulting to "open". */
export function laneFor(status: string): CaseState {
  return (CASE_STATES as readonly string[]).includes(status) ? (status as CaseState) : "open";
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- derive`
Expected: PASS (all cases green).

- [ ] **Step 5: Commit**

```bash
git add lib/ui/derive.ts lib/ui/derive.test.ts
git commit -m "feat(ui): tested display derivation helpers (pips, helga, outcome, lane)"
```

---

## Task 4: Extend the dashboard API

**Files:**
- Modify: `app/api/dashboard/route.ts`

- [ ] **Step 1: Add queue counts, counterparty tallies, richer needsHuman**

Replace the body of `GET` in `app/api/dashboard/route.ts` (keep imports) with:

```ts
export async function GET() {
  try {
    const allCases = await db.select().from(cases);
    const allCalls = await db.select().from(calls).orderBy(desc(calls.createdAt));
    const recentCalls = allCalls.slice(0, 8);
    const needsHuman = allCases.filter((c) => c.status === "needs_human");
    const live = allCases.filter((c) => c.status === "calling");
    const pendingReminders = await db
      .select()
      .from(reminders)
      .where(eq(reminders.status, "pending"));
    const today = new Date().toISOString().slice(0, 10);
    const kpis = computeKpis(
      allCases.map((c) => ({ status: c.status })),
      allCalls.map((c) => ({ createdAt: c.createdAt, scorecard: c.scorecard as any })),
      today,
    );

    // Latest scorecard per case (calls are already createdAt-desc).
    const latestScorecardByCase = new Map<string, unknown>();
    const callCountByCase = new Map<string, number>();
    for (const c of allCalls) {
      callCountByCase.set(c.caseId, (callCountByCase.get(c.caseId) ?? 0) + 1);
      if (!latestScorecardByCase.has(c.caseId)) {
        latestScorecardByCase.set(c.caseId, c.scorecard);
      }
    }

    // Queue counts keyed by lane name used in the UI.
    const queues = {
      needs_human: needsHuman.length,
      calling: live.length,
      waiting: allCases.filter((c) => c.status === "waiting").length,
      closed: allCases.filter((c) => c.status === "closed").length,
      all: allCases.length,
    };

    // Counterparty tallies (by current counterparty type, "unassigned" when null).
    const counterparties: Record<string, number> = {};
    for (const c of allCases) {
      const key = c.currentCounterpartyType ?? "unassigned";
      counterparties[key] = (counterparties[key] ?? 0) + 1;
    }

    return NextResponse.json({
      needsHuman: needsHuman.map((c) => ({
        id: c.id,
        title: c.title,
        intent: c.intent,
        counterparty: c.currentCounterpartyType,
        createdAt: c.createdAt,
        helga: latestScorecardByCase.get(c.id) ?? null,
        callCount: callCountByCase.get(c.id) ?? 0,
      })),
      live: live.map((c) => ({
        id: c.id,
        title: c.title,
        counterparty: c.currentCounterpartyType,
      })),
      reminders: pendingReminders.map((r) => ({ id: r.id, caseId: r.caseId, reason: r.reason })),
      kpis,
      queues,
      counterparties,
      recentCalls: recentCalls.map((c) => ({
        id: c.id,
        caseId: c.caseId,
        counterparty: c.counterpartyType,
        scorecard: c.scorecard,
        createdAt: c.createdAt,
      })),
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
```

- [ ] **Step 2: Verify typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Verify the route returns the new shape**

Run (in one terminal): `npm run dev`
Then: `curl -s http://localhost:3000/api/dashboard | npx --yes json 2>/dev/null | head -40` (or open the URL).
Expected: JSON contains `queues`, `counterparties`, and `needsHuman[].intent`. (If the DB is empty, run `npm run seed` first.)

- [ ] **Step 4: Commit**

```bash
git add app/api/dashboard/route.ts
git commit -m "feat(api): dashboard returns queue counts, counterparty tallies, richer needsHuman"
```

---

## Task 5: App shell — dark nav rail + header

**Files:**
- Create: `components/shell/NavRail.tsx`
- Create: `components/shell/ShellHeader.tsx`
- Create: `components/shell/ShellStatus.tsx`
- Modify: `app/(app)/layout.tsx`

- [ ] **Step 1: Create the nav rail (client, active-route aware)**

Create `components/shell/NavRail.tsx`:

```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconDashboard, IconCases, IconCalls, IconSettings } from "@/components/ui/icons";

const ITEMS = [
  { href: "/", label: "Dashboard", Icon: IconDashboard },
  { href: "/cases", label: "Cases", Icon: IconCases },
  { href: "/calls", label: "Calls", Icon: IconCalls },
  { href: "/settings", label: "Settings", Icon: IconSettings },
];

function isActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function NavRail() {
  const pathname = usePathname();
  return (
    <div className="z-20 flex w-[66px] shrink-0 flex-col items-center border-r border-hairline bg-panel py-3.5">
      <div className="mb-[18px] flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] border border-line2 bg-black">
        <div className="-mt-[3px] h-[11px] w-[11px] -rotate-45 border-2 border-r-0 border-t-0 border-voltage" />
      </div>
      <nav className="flex w-full flex-col gap-0.5">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = isActive(href, pathname);
          return (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center gap-[5px] py-2.5 ${
                active ? "text-voltage" : "text-ink-faint hover:text-ink-dim"
              }`}
            >
              {active && (
                <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-sm bg-voltage" />
              )}
              <Icon />
              <span className="font-mono text-[8px] tracking-[0.04em]">{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="flex-1" />
      <div className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border border-line2 bg-raised text-[11px] font-semibold text-ink-dim">
        OP
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create the live status client component**

Create `components/shell/ShellStatus.tsx`:

```tsx
"use client";
import { useEffect, useState } from "react";

type Kpis = {
  resolutionRate: number;
  avgHelga: number | null;
  readbackAccuracy: number | null;
};

const fmtClock = (d: Date) => d.toTimeString().slice(0, 8);

export function ShellStatus() {
  const [clock, setClock] = useState("--:--:--");
  const [kpis, setKpis] = useState<Kpis | null>(null);

  useEffect(() => {
    setClock(fmtClock(new Date()));
    const t = setInterval(() => setClock(fmtClock(new Date())), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setKpis(data.kpis ?? null);
      }
    }
    tick();
    const t = setInterval(tick, 4000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  const cells: { value: string; label: string; color: string }[] = [
    {
      value: kpis ? `${kpis.resolutionRate}%` : "—",
      label: "res",
      color: kpis && kpis.resolutionRate > 0 ? "text-ink" : "text-escalate",
    },
    {
      value: kpis?.avgHelga != null ? `${kpis.avgHelga}/10` : "—",
      label: "helga",
      color: "text-amber",
    },
    {
      value: kpis?.readbackAccuracy != null ? `${kpis.readbackAccuracy}%` : "—",
      label: "readbk",
      color: "text-ink",
    },
  ];

  return (
    <>
      <div className="flex items-center gap-[7px]">
        <span className="h-[7px] w-[7px] rounded-full bg-voltage" />
        <span className="font-mono text-[11px] tracking-[0.06em] text-voltage">LIVE</span>
        <span className="font-mono text-[11px] text-ink-faint">{clock}</span>
      </div>
      <div className="flex flex-1 justify-center">
        <div className="flex h-8 w-full max-w-[440px] items-center gap-2 rounded-[7px] border border-line2 px-3 text-ink-faint">
          <span className="text-[12.5px]">Search cases, counterparties, MaLo-IDs…</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {cells.map((c, i) => (
          <div key={c.label} className="flex items-center gap-2">
            {i > 0 && <span className="h-[22px] w-px bg-hairline" />}
            <div className="text-right">
              <div className={`font-mono text-xs font-semibold ${c.color}`}>{c.value}</div>
              <div className="font-mono text-[8px] uppercase tracking-[0.08em] text-ink-faint">
                {c.label}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
```

- [ ] **Step 3: Create the header wrapper**

Create `components/shell/ShellHeader.tsx`:

```tsx
import { ShellStatus } from "@/components/shell/ShellStatus";

export function ShellHeader() {
  return (
    <header className="flex h-[54px] shrink-0 items-center gap-[18px] border-b border-hairline bg-paper px-[22px]">
      <div className="font-mono text-[13px] font-semibold tracking-[0.18em] text-ink">NOMOS</div>
      <ShellStatus />
    </header>
  );
}
```

- [ ] **Step 4: Rebuild the app layout**

Replace `app/(app)/layout.tsx` entirely with:

```tsx
import { NavRail } from "@/components/shell/NavRail";
import { ShellHeader } from "@/components/shell/ShellHeader";

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex h-screen overflow-hidden bg-paper text-ink">
      <NavRail />
      <div className="flex min-w-0 flex-1 flex-col">
        <ShellHeader />
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
```

> Note: `main` is now `overflow-hidden` with column layout so the dashboard/cases pages own their internal scrolling (matching the prototype's fixed shell). Pages that need to scroll their whole content (settings, detail pages) must wrap themselves in an `overflow-y-auto` container — handled in their respective tasks.

- [ ] **Step 5: Verify build + visual**

Run: `npm run build` → Expected: PASS.
Run `npm run dev`, open `http://localhost:3000`. Expected: dark shell with left nav rail (lime active border on Dashboard), top header with NOMOS + LIVE clock + KPI cells.

- [ ] **Step 6: Commit**

```bash
git add components/shell app/(app)/layout.tsx
git commit -m "feat(shell): dark nav rail + header with live status/KPIs"
```

---

## Task 6: `/calls` index page

**Files:**
- Create: `app/(app)/calls/page.tsx`
- Create: `components/calls/RecentCallsList.tsx`

- [ ] **Step 1: Create the recent-calls list component**

Create `components/calls/RecentCallsList.tsx`:

```tsx
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { pipsFromScorecard } from "@/lib/ui/derive";
import type { Scorecard } from "@/lib/types";

type RecentCall = {
  id: string;
  caseId: string;
  counterparty: string;
  scorecard: Scorecard | null;
};

function Pips({ scorecard }: { scorecard: Scorecard | null }) {
  const pips = pipsFromScorecard(scorecard);
  if (!pips) return <span className="font-mono text-[11px] text-ink-faint">unscored</span>;
  return (
    <div className="flex gap-[3px]">
      {pips.map((p) => (
        <span
          key={p.letter}
          className={`flex h-[18px] w-[18px] items-center justify-center rounded font-mono text-[9px] ${
            p.ok ? "bg-green/20 text-green" : "border border-escalate/45 text-escalate"
          }`}
        >
          {p.letter}
        </span>
      ))}
    </div>
  );
}

export function RecentCallsList({ initial }: { initial: RecentCall[] }) {
  const [calls, setCalls] = useState<RecentCall[]>(initial);

  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok && active) setCalls((await res.json()).recentCalls ?? []);
    }
    const t = setInterval(tick, 4000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  if (calls.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-line2 p-10 text-center text-sm text-ink-faint">
        No calls yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[10px] border border-hairline bg-panel">
      {calls.map((rc) => (
        <Link
          key={rc.id}
          href={`/calls/${rc.id}`}
          className="flex items-center gap-[14px] border-b border-hairline px-4 py-[13px] last:border-b-0 hover:bg-raised"
        >
          <span className="w-[88px] truncate font-mono text-xs text-ink">{rc.caseId}</span>
          <span className="w-9 font-mono text-[11px] text-ink-faint">{rc.counterparty}</span>
          <Pips scorecard={rc.scorecard} />
          <div className="flex-1" />
          <span className="text-xs text-ink-dim">Call review →</span>
        </Link>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Create the page (server, fetches initial data)**

Create `app/(app)/calls/page.tsx`:

```tsx
import { headers } from "next/headers";
import { RecentCallsList } from "@/components/calls/RecentCallsList";

export const dynamic = "force-dynamic";

async function fetchInitial() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : "";
  const res = await fetch(`${base}/api/dashboard`, { cache: "no-store" });
  return res.ok ? res.json() : { recentCalls: [] };
}

export default async function CallsIndexPage() {
  const data = await fetchInitial();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
      <div className="max-w-[760px]">
        <div className="mb-1 flex items-baseline gap-2.5">
          <h1 className="font-display text-lg font-semibold tracking-tight text-ink">Recent calls</h1>
          <span className="font-mono text-[11px] text-ink-faint">last 24h · scored D·R·Dx·N</span>
        </div>
        <p className="mb-5 text-[13px] text-ink-dim">
          Disclosure · Readback · Diagnosis · Next-step — each call graded against the four clearing
          checks.
        </p>
        <RecentCallsList initial={data.recentCalls ?? []} />
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify build + visual**

Run: `npm run build` → PASS.
Open `http://localhost:3000/calls`. Expected: dark "Recent calls" list; Calls nav item active; rows link to `/calls/[id]`.

- [ ] **Step 4: Commit**

```bash
git add app/(app)/calls/page.tsx components/calls/RecentCallsList.tsx
git commit -m "feat(calls): dark recent-calls index page"
```

---

## Task 7: Dashboard rebuild (3-column)

**Files:**
- Create: `components/dashboard/QueuesRail.tsx`
- Create: `components/dashboard/NeedsHumanList.tsx`
- Create: `components/dashboard/CaseDetailPane.tsx`
- Rewrite: `components/dashboard/DashboardClient.tsx`
- Rewrite: `app/(app)/page.tsx`

- [ ] **Step 1: Queues rail**

Create `components/dashboard/QueuesRail.tsx`:

```tsx
type Queues = { needs_human: number; calling: number; waiting: number; closed: number; all: number };
type Kpis = { resolutionRate: number; avgHelga: number | null; readbackAccuracy: number | null };

const cpLabel = (k: string) =>
  k === "unassigned" ? "Unassigned" : k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function QueuesRail({
  queues,
  counterparties,
  kpis,
}: {
  queues: Queues;
  counterparties: Record<string, number>;
  kpis: Kpis;
}) {
  const rows: { label: string; value: number; dot: string; hot?: boolean }[] = [
    { label: "Needs human", value: queues.needs_human, dot: "bg-amber", hot: queues.needs_human > 0 },
    { label: "Calling", value: queues.calling, dot: "bg-voltage" },
    { label: "Waiting", value: queues.waiting, dot: "bg-blue" },
    { label: "Closed", value: queues.closed, dot: "bg-green" },
    { label: "All cases", value: queues.all, dot: "bg-ink-faint" },
  ];
  const fleet: { label: string; value: string; color: string }[] = [
    {
      label: "Resolution",
      value: `${kpis.resolutionRate}%`,
      color: kpis.resolutionRate > 0 ? "text-ink-dim" : "text-escalate",
    },
    { label: "Avg Helga", value: kpis.avgHelga != null ? `${kpis.avgHelga}/10` : "—", color: "text-amber" },
    {
      label: "Readback",
      value: kpis.readbackAccuracy != null ? `${kpis.readbackAccuracy}%` : "—",
      color: "text-ink-dim",
    },
  ];

  return (
    <div className="flex flex-col gap-[3px] border-r border-hairline p-4">
      <div className="mb-2 px-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
        Queues
      </div>
      {rows.map((r) => (
        <div
          key={r.label}
          className={`flex items-center gap-2.5 rounded-[7px] px-2.5 py-2 ${r.hot ? "bg-amber/10" : ""}`}
        >
          <span className={`h-[7px] w-[7px] rounded-full ${r.dot}`} />
          <span className={`flex-1 text-[13px] ${r.hot ? "font-medium text-ink" : "text-ink-dim"}`}>
            {r.label}
          </span>
          {r.hot ? (
            <span className="rounded bg-amber px-1.5 font-mono text-[11px] font-semibold text-black">
              {r.value}
            </span>
          ) : (
            <span className="font-mono text-[11px] text-ink-faint">{r.value}</span>
          )}
        </div>
      ))}

      <div className="mb-2 mt-[18px] px-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
        Counterparty
      </div>
      {Object.entries(counterparties).map(([key, n]) => (
        <div key={key} className="flex items-center gap-2.5 px-2.5 py-[7px] text-[12.5px] text-ink-dim">
          <span className="flex-1">{cpLabel(key)}</span>
          <span className="font-mono text-[11px] text-ink-faint">{n}</span>
        </div>
      ))}

      <div className="flex-1" />
      <div className="rounded-lg border border-hairline bg-panel p-3">
        <div className="mb-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
          Fleet today
        </div>
        {fleet.map((f, i) => (
          <div
            key={f.label}
            className={`flex justify-between text-xs text-ink-dim ${i < 2 ? "mb-1" : ""}`}
          >
            <span>{f.label}</span>
            <span className={`font-mono ${f.color}`}>{f.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Needs-human list**

Create `components/dashboard/NeedsHumanList.tsx`:

```tsx
import { helgaDisplay } from "@/lib/ui/derive";
import type { Scorecard } from "@/lib/types";

export type NeedsHumanItem = {
  id: string;
  title: string;
  intent: string;
  counterparty: string | null;
  createdAt: string;
  helga: Scorecard | null;
  callCount: number;
};

const ago = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

export function NeedsHumanList({
  items,
  selectedId,
  onSelect,
}: {
  items: NeedsHumanItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex min-h-0 flex-col border-r border-hairline">
      <div className="flex shrink-0 items-center gap-2.5 border-b border-hairline px-5 py-3.5">
        <div className="text-sm font-semibold text-ink">Needs human</div>
        <div className="font-mono text-[11px] text-ink-faint">{items.length} cases · oldest first</div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-faint">All clear — nothing waiting.</div>
        ) : (
          items.map((row) => {
            const selected = row.id === selectedId;
            const h = helgaDisplay(row.helga);
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => onSelect(row.id)}
                className={`flex w-full gap-[13px] border-b border-hairline px-5 py-[15px] text-left ${
                  selected ? "border-l-2 border-l-amber bg-raised" : "border-l-2 border-l-transparent"
                }`}
              >
                <span className="mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full bg-amber" />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 text-sm font-semibold text-ink">{row.title}</div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">
                      {row.id}
                    </span>
                    <span className="rounded border border-amber/40 px-1.5 py-px font-mono text-[10px] capitalize text-amber">
                      {row.intent.replace(/_/g, " ")}
                    </span>
                    <span className="text-[11.5px] capitalize text-ink-faint">
                      {(row.counterparty ?? "unassigned").replace(/_/g, " ")}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-ink-faint">Helga</span>
                    <span className={`rounded border border-${h.color}/40 px-1.5 font-mono text-[11px] text-${h.color}`}>
                      {h.value}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-ink-faint">
                    {row.callCount} call{row.callCount === 1 ? "" : "s"}
                  </span>
                  <span className="font-mono text-[10px] text-ink-faint">{ago(row.createdAt)}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
```

> Note on dynamic token classes: Tailwind cannot see `border-${h.color}/40` at build time. To keep these safe, add an explicit safelist in `tailwind.config.ts` `safelist: ["text-green","text-amber","text-escalate","text-ink-faint","border-green/40","border-amber/40","border-escalate/40","border-ink-faint/40"]`. Do this in Step 5 below.

- [ ] **Step 3: Case detail pane (lazy-fetches full case)**

Create `components/dashboard/CaseDetailPane.tsx`:

```tsx
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { IconBolt } from "@/components/ui/icons";
import { pipsFromScorecard, callOutcome } from "@/lib/ui/derive";
import type { Scorecard } from "@/lib/types";

type DetailCall = { id: string; status: string; scorecard: Scorecard | null };
type DetailAction = { seq: number; type: string; description: string; result: string };
type FullCase = {
  id: string;
  title: string;
  intent: string;
  status: string;
  currentCounterpartyType: string | null;
  calls: DetailCall[];
  actions: DetailAction[];
};

const Label = ({ children }: { children: React.ReactNode }) => (
  <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">{children}</div>
);

export function CaseDetailPane({ caseId }: { caseId: string | null }) {
  const [data, setData] = useState<FullCase | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!caseId) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/cases/${caseId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [caseId]);

  if (!caseId) {
    return (
      <div className="flex items-center justify-center p-10 text-sm text-ink-faint">
        Select a case to see details.
      </div>
    );
  }
  if (loading && !data) {
    return <div className="p-5 text-sm text-ink-faint">Loading…</div>;
  }
  if (!data) {
    return <div className="p-5 text-sm text-ink-faint">Could not load case.</div>;
  }

  const hasCalls = data.calls.length > 0;

  return (
    <div className="flex min-h-0 flex-col">
      <div className="shrink-0 border-b border-hairline px-5 pb-4 pt-[18px]">
        <div className="mb-2 flex items-center gap-2">
          <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">{data.id}</span>
          <span className="rounded border border-amber/40 px-1.5 py-px font-mono text-[10px] capitalize text-amber">
            {data.intent.replace(/_/g, " ")}
          </span>
          <span className="font-mono text-[10px] capitalize text-ink-faint">
            {data.status.replace(/_/g, " ")}
          </span>
        </div>
        <div className="mb-2.5 text-[17px] font-semibold tracking-tight text-ink">{data.title}</div>
        <Link
          href={`/cases/${data.id}`}
          className="mb-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-voltage"
        >
          Open full case ↗
        </Link>
        <div className="flex gap-2">
          <button className="flex-1 cursor-default rounded-md bg-amber px-3 py-2.5 text-[12.5px] font-semibold text-black">
            Take over
          </button>
          <button className="cursor-default rounded-md border border-line2 px-3.5 py-2.5 text-[12.5px] font-medium text-ink">
            Reminder
          </button>
          <button className="cursor-default rounded-md border border-line2 px-3.5 py-2.5 text-[12.5px] font-medium text-ink">
            Resolve
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        <div className="mb-[18px] flex items-center gap-3 rounded-lg border border-hairline bg-panel px-3.5 py-3">
          <div className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-line2 text-ink-dim">
            <IconBolt />
          </div>
          <div className="flex-1">
            <div className="text-[13px] font-medium text-ink">
              {(data.currentCounterpartyType ?? "unassigned").replace(/_/g, " ")}
            </div>
            <div className="font-mono text-[11px] text-ink-faint">Counterparty</div>
          </div>
        </div>

        <div className="mb-3">
          <Label>Action timeline</Label>
        </div>
        {data.actions.length === 0 ? (
          <div className="mb-5 rounded-lg border border-dashed border-line2 p-3.5 text-center text-xs text-ink-faint">
            No actions yet.
          </div>
        ) : (
          <div className="relative mb-5 pl-[22px]">
            <div className="absolute bottom-1 left-1.5 top-1 w-px bg-line2" />
            {[...data.actions]
              .sort((a, b) => a.seq - b.seq)
              .map((t) => (
                <div key={t.seq} className="relative mb-3.5">
                  <div
                    className={`absolute -left-[22px] top-px h-[13px] w-[13px] rounded-full border-2 bg-paper ${
                      t.result === "failed" ? "border-escalate" : "border-green"
                    }`}
                  />
                  <div className="text-[12.5px] text-ink">{String(t.type).replace(/_/g, " ")}</div>
                  <div className="text-[11.5px] text-ink-faint">{t.description}</div>
                </div>
              ))}
          </div>
        )}

        <div className="mb-3">
          <Label>Calls</Label>
        </div>
        {hasCalls ? (
          <div className="rounded-lg border border-hairline bg-panel px-3.5 py-1.5">
            {data.calls.map((call) => {
              const pips = pipsFromScorecard(call.scorecard);
              return (
                <Link
                  key={call.id}
                  href={`/calls/${call.id}`}
                  className="flex items-center gap-2 border-b border-hairline py-2.5 last:border-b-0"
                >
                  <span className="flex-1 font-mono text-[11px] text-ink-dim">{call.id}</span>
                  <span className="font-mono text-[10px] text-ink-faint">{callOutcome(call.scorecard)}</span>
                  {pips && (
                    <div className="flex gap-[3px]">
                      {pips.map((p) => (
                        <span
                          key={p.letter}
                          className={`flex h-[18px] w-[18px] items-center justify-center rounded font-mono text-[9px] ${
                            p.ok ? "bg-green/20 text-green" : "border border-escalate/45 text-escalate"
                          }`}
                        >
                          {p.letter}
                        </span>
                      ))}
                    </div>
                  )}
                  <span className="text-[13px] text-ink-faint">→</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-line2 p-3.5 text-center text-xs text-ink-faint">
            No calls placed yet
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Rewrite the dashboard client (orchestrates the 3 columns + selection + polling)**

Replace `components/dashboard/DashboardClient.tsx` entirely with:

```tsx
"use client";
import { useEffect, useState } from "react";
import { QueuesRail } from "@/components/dashboard/QueuesRail";
import { NeedsHumanList, type NeedsHumanItem } from "@/components/dashboard/NeedsHumanList";
import { CaseDetailPane } from "@/components/dashboard/CaseDetailPane";

type DashboardData = {
  needsHuman: NeedsHumanItem[];
  queues: { needs_human: number; calling: number; waiting: number; closed: number; all: number };
  counterparties: Record<string, number>;
  kpis: { resolutionRate: number; avgHelga: number | null; readbackAccuracy: number | null };
};

export function DashboardClient({ initial }: { initial: DashboardData | null }) {
  const [data, setData] = useState<DashboardData | null>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(
    initial?.needsHuman[0]?.id ?? null,
  );

  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok && active) setData(await res.json());
    }
    const t = setInterval(tick, 4000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  if (!data) {
    return <div className="p-6 text-sm text-ink-dim">No data — seed the database.</div>;
  }

  // Keep a valid selection when the list changes.
  const validSelection =
    selectedId && data.needsHuman.some((c) => c.id === selectedId)
      ? selectedId
      : data.needsHuman[0]?.id ?? null;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[212px_1fr_460px]">
      <QueuesRail queues={data.queues} counterparties={data.counterparties} kpis={data.kpis} />
      <NeedsHumanList items={data.needsHuman} selectedId={validSelection} onSelect={setSelectedId} />
      <CaseDetailPane caseId={validSelection} />
    </div>
  );
}
```

- [ ] **Step 5: Rewrite the dashboard page + safelist dynamic tokens**

Replace `app/(app)/page.tsx` entirely with:

```tsx
import { headers } from "next/headers";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";

async function fetchInitial() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : "";
  const res = await fetch(`${base}/api/dashboard`, { cache: "no-store" });
  return res.ok ? res.json() : null;
}

export default async function DashboardPage() {
  const initial = await fetchInitial();
  return <DashboardClient initial={initial} />;
}
```

Then add a `safelist` to `tailwind.config.ts` (top-level, sibling of `content`) so the Helga band classes survive purge:

```ts
  safelist: [
    "text-green", "text-amber", "text-escalate", "text-ink-faint",
    "border-green/40", "border-amber/40", "border-escalate/40", "border-ink-faint/40",
  ],
```

- [ ] **Step 6: Verify build + visual**

Run: `npm run build` → PASS.
Open `http://localhost:3000`. Expected: three columns — queues rail, needs-human list, detail pane. Clicking a row loads its timeline + calls in the pane. Helga badges show correct colour. Empty states when no needs-human cases.

- [ ] **Step 7: Commit**

```bash
git add components/dashboard app/(app)/page.tsx tailwind.config.ts
git commit -m "feat(dashboard): 3-column dark console (queues, needs-human, detail pane)"
```

---

## Task 8: Cases board rebuild (6 lanes + footer)

**Files:**
- Create: `components/cases/CaseLaneCard.tsx`
- Create: `components/cases/CasesBoardClient.tsx`
- Rewrite: `app/(app)/cases/page.tsx`

- [ ] **Step 1: Lane card**

Create `components/cases/CaseLaneCard.tsx`:

```tsx
import Link from "next/link";
import { pipsFromScorecard } from "@/lib/ui/derive";
import type { Scorecard } from "@/lib/types";

export type BoardCall = { id: string; status: string; scorecard: Scorecard | null };
export type BoardCase = {
  id: string;
  title?: string;
  intent: string;
  status: string;
  currentCounterpartyType: string | null;
  calls?: BoardCall[];
};

function latestScorecard(calls?: BoardCall[]): Scorecard | null {
  if (!calls || calls.length === 0) return null;
  return calls[calls.length - 1]?.scorecard ?? null;
}

export function CaseLaneCard({
  data,
  selected,
  onSelect,
}: {
  data: BoardCase;
  selected: boolean;
  onSelect: () => void;
}) {
  const sc = latestScorecard(data.calls);
  const pips = pipsFromScorecard(sc);
  const win = sc?.winCondition;
  const glyph = win === undefined || win === null ? "" : win ? "✓" : "✗";
  const glyphColor = win ? "text-voltage" : "text-escalate";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`block w-full rounded-lg border bg-panel p-2.5 text-left ${
        selected ? "border-amber" : "border-line2 hover:border-ink-dim"
      }`}
    >
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">{data.id}</span>
        {glyph && <span className={`text-[10px] ${glyphColor}`}>{glyph}</span>}
      </div>
      <div className="mb-1.5 text-[12.5px] font-medium capitalize leading-tight text-ink">
        {data.title || data.intent.replace(/_/g, " ")}
      </div>
      {pips && (
        <div className="mb-1.5 flex gap-[2.5px]">
          {pips.map((p) => (
            <span
              key={p.letter}
              className={`h-[13px] w-[13px] rounded-sm ${
                p.ok ? "bg-green/20" : "border border-escalate/45"
              }`}
            />
          ))}
        </div>
      )}
      <div className="text-[10.5px] capitalize text-ink-faint">
        {(data.currentCounterpartyType ?? "—").replace(/_/g, " ")} · {data.intent.replace(/_/g, " ")}
      </div>
    </button>
  );
}
```

- [ ] **Step 2: Board client (lanes + footer + selection)**

Create `components/cases/CasesBoardClient.tsx`:

```tsx
"use client";
import Link from "next/link";
import { useState } from "react";
import { CASE_STATES, type CaseState } from "@/lib/types";
import { CaseLaneCard, type BoardCase } from "@/components/cases/CaseLaneCard";
import { laneFor } from "@/lib/ui/derive";

const LANE_META: Record<CaseState, { name: string; dot: string; note: string }> = {
  open: { name: "Open", dot: "bg-ink-faint", note: "empty" },
  calling: { name: "Calling", dot: "bg-voltage", note: "empty" },
  processing: { name: "Processing", dot: "bg-ink-faint", note: "empty" },
  waiting: { name: "Waiting", dot: "bg-blue", note: "empty" },
  needs_human: { name: "Needs human", dot: "bg-amber", note: "routed inline from calling" },
  closed: { name: "Closed", dot: "bg-green", note: "empty" },
};

export function CasesBoardClient({ cases }: { cases: BoardCase[] }) {
  const byLane = new Map<CaseState, BoardCase[]>();
  for (const s of CASE_STATES) byLane.set(s, []);
  for (const c of cases) byLane.get(laneFor(c.status))!.push(c);

  const [selectedId, setSelectedId] = useState<string | null>(cases[0]?.id ?? null);
  const selected = cases.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-6 gap-px bg-hairline">
        {CASE_STATES.map((state) => {
          const meta = LANE_META[state];
          const items = byLane.get(state)!;
          return (
            <div key={state} className="flex min-h-0 flex-col bg-paper px-3 py-3.5">
              <div className="mb-3 flex shrink-0 items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                <span className="flex-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-dim">
                  {meta.name}
                </span>
                <span className="font-mono text-[11px] text-ink-dim">{items.length}</span>
              </div>
              {items.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line2 px-2 text-center text-[11px] leading-tight text-ink-faint">
                  {meta.note}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 overflow-y-auto">
                  {items.map((c) => (
                    <CaseLaneCard
                      key={c.id}
                      data={c}
                      selected={c.id === selectedId}
                      onSelect={() => setSelectedId(c.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {selected && (
        <div className="flex shrink-0 items-center gap-6 border-t border-hairline bg-panel px-[22px] py-3.5">
          <div className="w-[300px] shrink-0">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="whitespace-nowrap font-mono text-[10px] text-ink-faint">
                {selected.id}
              </span>
              <span className="rounded border border-amber/40 px-1.5 py-px font-mono text-[10px] capitalize text-amber">
                {selected.intent.replace(/_/g, " ")}
              </span>
              <span className="font-mono text-[10px] capitalize text-ink-faint">
                {selected.status.replace(/_/g, " ")}
              </span>
            </div>
            <div className="text-sm font-semibold leading-tight tracking-tight text-ink">
              {selected.title || selected.intent.replace(/_/g, " ")}
            </div>
          </div>
          <div className="flex-1" />
          <div className="flex shrink-0 gap-2">
            {selected.calls && selected.calls[0] && (
              <Link
                href={`/calls/${selected.calls[selected.calls.length - 1].id}`}
                className="whitespace-nowrap rounded-md border border-line2 px-3.5 py-2 text-[12.5px] font-medium text-ink"
              >
                Open call review
              </Link>
            )}
            <Link
              href={`/cases/${selected.id}`}
              className="whitespace-nowrap rounded-md bg-amber px-4 py-2 text-[12.5px] font-semibold text-black"
            >
              Open case ↗
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Rewrite the cases page (server fetch → client board)**

Replace `app/(app)/cases/page.tsx` entirely with:

```tsx
import { headers } from "next/headers";
import { CasesBoardClient } from "@/components/cases/CasesBoardClient";
import type { BoardCase } from "@/components/cases/CaseLaneCard";

export const dynamic = "force-dynamic";

async function fetchCases(): Promise<BoardCase[]> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : "";
  try {
    const res = await fetch(`${base}/api/cases`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as BoardCase[]) : [];
  } catch {
    return [];
  }
}

export default async function CasesBoardPage() {
  const cases = await fetchCases();
  if (cases.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="rounded-card border border-dashed border-line2 p-10 text-center">
          <p className="text-sm font-medium text-ink">No cases to show.</p>
          <p className="mt-1 text-xs text-ink-faint">Seed the database or check the API.</p>
        </div>
      </div>
    );
  }
  return <CasesBoardClient cases={cases} />;
}
```

- [ ] **Step 4: Verify build + visual**

Run: `npm run build` → PASS.
Open `http://localhost:3000/cases`. Expected: 6 lanes with hairline gutters, cards with mini-pips, empty lanes show notes, footer bar reflects the selected card, "Open case ↗" navigates to `/cases/[id]`.

- [ ] **Step 5: Commit**

```bash
git add components/cases app/(app)/cases/page.tsx
git commit -m "feat(cases): dark 6-lane board with footer context bar"
```

---

## Task 9: Restyle detail pages + shared components to tokens

**Files:**
- Modify: `components/ui/Chip.tsx` (verify only)
- Modify: `components/case/ActionTimeline.tsx`
- Modify: `components/call/Scorecard.tsx`
- Modify: `app/(app)/cases/[id]/page.tsx`
- Modify: `app/(app)/calls/[id]/page.tsx`

- [ ] **Step 1: ActionTimeline → tokens**

In `components/case/ActionTimeline.tsx`, replace `resultStyle` and the JSX color classes:

```tsx
function resultStyle(result: string): string {
  switch (result) {
    case "success":
      return "text-green";
    case "failed":
      return "text-escalate";
    case "pending":
      return "text-amber";
    default:
      return "text-ink-dim";
  }
}
```

And in the JSX, change:
- `text-sm text-neutral-500` (empty state) → `text-sm text-ink-faint`
- `border border-neutral-300` → `border border-hairline`
- `border-b border-neutral-200` → `border-b border-hairline`
- `text-neutral-400` → `text-ink-faint`
- `text-neutral-500` (type label) → `text-ink-faint`

- [ ] **Step 2: Scorecard → tokens**

In `components/call/Scorecard.tsx`:
- `CheckRow` border: `border-neutral-200` → `border-hairline`
- pass/fail badge: `bg-emerald-600 text-white` → `bg-green text-black`; `bg-red-600 text-white` → `bg-escalate text-black`
- empty state: `border-dashed border-neutral-300 bg-paper ... text-neutral-500` → `border-dashed border-line2 bg-panel ... text-ink-faint`
- panel wrappers: `border border-ink bg-paper` → `border border-hairline bg-panel`
- headings `text-neutral-600` → `text-ink-faint`
- helga number `text-ink` stays; `/ 10 Helga score` `text-neutral-500` → `text-ink-faint`
- judge notes `text-neutral-700` → `text-ink-dim`

- [ ] **Step 3: Case detail page → dark**

In `app/(app)/cases/[id]/page.tsx`, wrap the returned content in a scroll container and swap colors. Change the outer return wrappers:
- The not-found branch wrapper `<div>` → `<div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">`; its `text-neutral-500` → `text-ink-faint`; dashed box `border-neutral-300` → `border-line2`, `text-neutral-500` → `text-ink-faint`.
- Main branch: change `<div className="max-w-3xl pt-6">` → `<div className="min-h-0 flex-1 overflow-y-auto px-6 py-6"><div className="max-w-3xl">` and add a matching closing `</div>` before the final `</div>`.
- Back link `text-neutral-500 hover:underline` → `text-ink-faint hover:text-ink-dim`.
- `border-b border-neutral-300` → `border-b border-hairline`.
- All `text-neutral-500`/`text-neutral-600` → `text-ink-faint`/`text-ink-dim`.
- Calls list: `border border-neutral-300` → `border border-hairline`; `border-b border-neutral-200` → `border-b border-hairline`; `hover:bg-neutral-100` → `hover:bg-raised`; win glyph `text-emerald-600`/`text-red-600` → `text-voltage`/`text-escalate`.
- Reminders + final-report borders `border-neutral-300`/`border-neutral-200` → `border-hairline`; text `text-neutral-500` → `text-ink-faint`.

- [ ] **Step 4: Call review page → dark**

In `app/(app)/calls/[id]/page.tsx`:
- `EmptyState` `<main>` → add `min-h-0 flex-1 overflow-y-auto`; box `border-dashed border-neutral-400 bg-neutral-50` → `border-dashed border-line2 bg-panel`; `text-neutral-500` → `text-ink-faint`.
- Main `<main className="mx-auto max-w-5xl px-6 py-10">` → `<main className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto max-w-5xl px-6 py-10">` (+ closing `</div>` before `</main>`).
- header `border-ink` → `border-hairline`; `text-neutral-500` → `text-ink-faint`; status pill `border-ink` → `border-line2`.
- note block `border-ink bg-neutral-100 text-neutral-700` → `border-l-2 border-voltage bg-panel text-ink-dim`.
- section headings `text-neutral-600` → `text-ink-faint`.

- [ ] **Step 5: Verify build + visual + token sweep**

Run: `npm run build` → PASS.
Run a sweep for stragglers:
```bash
grep -rnE "neutral-[0-9]|emerald-[0-9]|red-[0-9]|bg-white|text-white" app components | grep -v "icons.tsx" || echo "clean"
```
Expected: `clean` (or only intentional `text-black`/`bg-black` on accent buttons, which is correct). Fix any remaining stragglers by mapping to the nearest token.
Open `/cases/<id>` and `/calls/<id>` (use a seeded id). Expected: both dark and consistent with the board.

- [ ] **Step 6: Commit**

```bash
git add components/case/ActionTimeline.tsx components/call/Scorecard.tsx "app/(app)/cases/[id]/page.tsx" "app/(app)/calls/[id]/page.tsx"
git commit -m "style(detail): dark token restyle of case + call detail pages"
```

---

## Task 10: Final verification sweep

**Files:** none (verification only)

- [ ] **Step 1: Full typecheck + build + tests**

Run: `npm run typecheck && npm test && npm run build`
Expected: all PASS.

- [ ] **Step 2: Global hardcoded-color sweep**

Run:
```bash
grep -rnE "neutral-[0-9]|emerald-[0-9]|amber-[0-9]|red-[0-9]|bg-white" app components | grep -vE "icons.tsx" || echo "clean"
```
Expected: `clean` except deliberate accent-on-color text (`text-black` on lime/amber buttons). Map any remainder to tokens.

- [ ] **Step 3: Manual smoke (seeded DB)**

If needed: `npm run seed`, then `npm run dev` and verify each route renders dark and wired:
- `/` — 3 columns; select a needs-human case → pane loads timeline/calls; KPI header live; clock ticks.
- `/cases` — 6 lanes; mini-pips; footer follows selection; links to detail.
- `/calls` — recent calls list; links to review.
- `/cases/[id]`, `/calls/[id]` — dark detail pages.
- `/settings`, `/admin` — inherit dark shell, still functional.
- Nav rail active border tracks the route.

- [ ] **Step 4: Final commit (if any sweep fixes were made)**

```bash
git add -A
git commit -m "chore(reskin): final dark-token sweep + verification"
```

---

## Self-Review Notes (coverage map)

- Spec §1 Theme tokens → Task 1.
- Spec §2 App shell (nav rail, header, KPIs, `/calls` index) → Tasks 5, 6.
- Spec §3 Dashboard 3-column + API extension → Tasks 4, 7.
- Spec §4 Cases 6-lane board + footer → Task 8.
- Spec §5 Detail pages restyle → Task 9.
- Spec §6 Derivation helpers → Task 3 (TDD).
- Spec "components touched" + token sweep → Tasks 9, 10.
- YAGNI (visual-only Take over/Resolve/Reminder, placeholder search) → honored in Tasks 5, 7.
