# UI Rethink — Settings & Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-skin the Nomos case-clearing app with one design language, turn the read-only Admin page into a full CRUD Settings surface, and build a three-band command-center Dashboard.

**Architecture:** Evolution of the existing monochrome editorial Next.js 15 app. Phase A installs design tokens, fonts, and reusable UI primitives. Phase B changes the Drizzle schema (`customers→users` + `status`, `supplier_dsos` join) and adds a CRUD repository with TDD'd dependency-guard and inheritance logic. Phase C exposes CRUD route handlers. Phase D builds the Settings UI (tables + drawer forms). Phase E builds the Dashboard (`/api/dashboard` aggregate with TDD'd KPI math + polling UI). Phase F rewires nav, redirects, and re-skins the Cases board.

**Tech Stack:** Next.js 15 (App Router), React 19, Drizzle ORM (Neon Postgres), Zod, Tailwind CSS, `next/font`, Vitest.

**Conventions:** TDD for all pure logic (repository guards, inheritance filter, KPI formulas). UI tasks verify via `npm run typecheck` + `npm run build`. Commit after every task. Run from repo root `/Users/arinzeogbonna/conductor/workspaces/nomos-hackathon/medan`.

---

## File Structure

**Created**
- `lib/fonts.ts` — `next/font` loaders (Space Grotesk, Inter, Geist Mono).
- `components/ui/{Button,Chip,StatusPill,StatCard,DataTable,Drawer,ConfirmDialog,Field,LivePulse}.tsx` — design primitives.
- `lib/db/entities.ts` — CRUD repository + dependency guards + inheritance filter.
- `lib/db/entities.test.ts`, `lib/dashboard/kpis.test.ts` — Vitest specs.
- `lib/validation/entities.ts` — Zod input schemas for CRUD.
- `lib/dashboard/kpis.ts` — pure KPI computation from rows.
- `app/api/admin/{suppliers,dsos,meter-operators,users}/route.ts` + `[id]/route.ts` — CRUD.
- `app/api/admin/users/[id]/create-case/route.ts` — status→case bridge.
- `app/api/dashboard/route.ts` — aggregate read.
- `app/(app)/settings/page.tsx` + `components/settings/{SettingsNav,EntityPanel,SupplierForm,DsoForm,MeterOperatorForm,UserForm,DsoMultiSelect}.tsx`.
- `app/(app)/page.tsx` → moved: new Dashboard lives at `app/(app)/page.tsx`; `components/dashboard/{NeedsHumanCard,LiveNowCard,KpiStrip,RecentCalls,DashboardClient}.tsx`.

**Modified**
- `tailwind.config.ts`, `app/globals.css`, `app/layout.tsx` (fonts), `app/(app)/layout.tsx` (nav).
- `lib/db/schema.ts`, `lib/db/cases.ts`, `app/api/elevenlabs/webhook/route.ts` (rename refs).
- `data/fixtures.ts`, `data/seed.ts` (users + status + supplier_dsos).
- `app/page.tsx` (redirect `/cases` → `/`), new `app/(app)/admin/page.tsx` → redirect to `/settings`.
- `components/case/{CaseCard,StatusBadge}.tsx` (re-skin).
- `lib/types.ts` (add `USER_STATUSES`).

---

# Phase A — Design foundation

### Task A1: Design tokens in Tailwind + CSS

**Files:**
- Modify: `tailwind.config.ts`
- Modify: `app/globals.css`

- [ ] **Step 1: Extend Tailwind theme**

Replace `tailwind.config.ts` with:

```ts
import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0a0a0a",
        paper: "#fafaf8",
        voltage: "#2bee4b",
        escalate: "#e42b0c",
        hairline: "rgba(10,10,10,0.12)",
      },
      borderColor: { DEFAULT: "rgba(10,10,10,0.12)" },
      borderRadius: { card: "10px", control: "8px" },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: { sheet: "0 1px 3px rgba(10,10,10,0.10), 0 8px 24px rgba(10,10,10,0.08)" },
      keyframes: {
        pulse2: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.35" } },
      },
      animation: { pulse2: "pulse2 1.4s ease-in-out infinite" },
    },
  },
  plugins: [],
} satisfies Config;
```

- [ ] **Step 2: Add base layer tokens to globals.css**

Replace `app/globals.css` body block so the whole file reads:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --paper: #fafaf8;
  --ink: #0a0a0a;
}

body {
  background: var(--paper);
  color: var(--ink);
  font-family: var(--font-body), ui-sans-serif, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}

.tabular { font-variant-numeric: tabular-nums; }
```

- [ ] **Step 3: Verify build**

Run: `npm run build`
Expected: PASS (compiles; no usage of new tokens yet).

- [ ] **Step 4: Commit**

```bash
git add tailwind.config.ts app/globals.css
git commit -m "feat(ui): design tokens — voltage accent, hairline, radius scale"
```

---

### Task A2: Fonts via next/font

**Files:**
- Create: `lib/fonts.ts`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Create font loaders**

`lib/fonts.ts`:

```ts
import { Space_Grotesk, Inter } from "next/font/google";
import { GeistMono } from "geist/font/mono";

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

export const mono = GeistMono;
// GeistMono exposes .variable = "--font-mono"
```

- [ ] **Step 2: Install geist**

Run: `npm install geist`
Expected: adds `geist` to dependencies.

- [ ] **Step 3: Wire variables onto <html>**

Replace `app/layout.tsx` body of the component:

```tsx
import type { Metadata } from "next";
import "./globals.css";
import { display, body, mono } from "@/lib/fonts";

export const metadata: Metadata = {
  title: "Nomos Voice Agent",
  description: "Autonomous German energy-market case clearing",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${mono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 4: Verify build**

Run: `npm run build`
Expected: PASS; fonts resolve.

- [ ] **Step 5: Commit**

```bash
git add lib/fonts.ts app/layout.tsx package.json package-lock.json
git commit -m "feat(ui): Space Grotesk / Inter / Geist Mono via next/font"
```

---

### Task A3: Core primitives — Button, Chip, StatusPill, LivePulse

**Files:**
- Create: `components/ui/Button.tsx`, `components/ui/Chip.tsx`, `components/ui/StatusPill.tsx`, `components/ui/LivePulse.tsx`

- [ ] **Step 1: Button**

`components/ui/Button.tsx`:

```tsx
import { type ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "ghost" | "danger";

const styles: Record<Variant, string> = {
  primary: "bg-voltage text-ink border-voltage hover:brightness-95",
  ghost: "bg-transparent text-ink border-hairline hover:border-ink",
  danger: "bg-transparent text-escalate border-escalate/40 hover:border-escalate",
};

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }
>(function Button({ variant = "ghost", className = "", ...props }, ref) {
  return (
    <button
      ref={ref}
      className={`inline-flex items-center justify-center gap-2 rounded-control border px-3.5 py-2 text-sm font-medium transition disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    />
  );
});
```

- [ ] **Step 2: Chip + StatusPill + LivePulse**

`components/ui/Chip.tsx`:

```tsx
export function Chip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "voltage" | "escalate";
}) {
  const map = {
    neutral: "border-hairline text-ink/70",
    voltage: "border-voltage/50 text-ink",
    escalate: "border-escalate/50 text-escalate",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${map[tone]}`}
    >
      {children}
    </span>
  );
}
```

`components/ui/LivePulse.tsx`:

```tsx
export function LivePulse({ tone = "voltage" }: { tone?: "voltage" | "escalate" }) {
  const c = tone === "voltage" ? "bg-voltage" : "bg-escalate";
  return (
    <span className="relative inline-flex h-2 w-2">
      <span className={`absolute inline-flex h-full w-full rounded-full ${c} animate-pulse2`} />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${c}`} />
    </span>
  );
}
```

`components/ui/StatusPill.tsx`:

```tsx
import { Chip } from "@/components/ui/Chip";
import { LivePulse } from "@/components/ui/LivePulse";

const TONE: Record<string, "neutral" | "voltage" | "escalate"> = {
  open: "neutral",
  calling: "voltage",
  processing: "neutral",
  waiting: "neutral",
  needs_human: "escalate",
  closed: "neutral",
  // user statuses
  active: "neutral",
  incomplete: "voltage",
  needs_info: "voltage",
  onboarding: "neutral",
  blocked: "escalate",
};

export function StatusPill({ status }: { status: string }) {
  const tone = TONE[status] ?? "neutral";
  return (
    <Chip tone={tone}>
      {status === "calling" ? <LivePulse /> : null}
      {status.replace(/_/g, " ")}
    </Chip>
  );
}
```

- [ ] **Step 3: Verify typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add components/ui/Button.tsx components/ui/Chip.tsx components/ui/StatusPill.tsx components/ui/LivePulse.tsx
git commit -m "feat(ui): Button, Chip, StatusPill, LivePulse primitives"
```

---

### Task A4: DataTable, StatCard, Drawer, ConfirmDialog, Field

**Files:**
- Create: `components/ui/DataTable.tsx`, `components/ui/StatCard.tsx`, `components/ui/Drawer.tsx`, `components/ui/ConfirmDialog.tsx`, `components/ui/Field.tsx`

- [ ] **Step 1: DataTable**

`components/ui/DataTable.tsx`:

```tsx
export interface Column<T> {
  key: keyof T | string;
  label: string;
  mono?: boolean;
  render?: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  actions,
  empty = "No rows yet.",
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  actions?: (row: T) => React.ReactNode;
  empty?: string;
}) {
  return (
    <div className="overflow-hidden rounded-card border border-hairline bg-white">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-hairline text-left text-xs uppercase tracking-wider text-ink/50">
            {columns.map((c) => (
              <th key={String(c.key)} className="px-4 py-2.5 font-medium">{c.label}</th>
            ))}
            {actions ? <th className="px-4 py-2.5" /> : null}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (actions ? 1 : 0)} className="px-4 py-8 text-center text-ink/40">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={rowKey(row)} className="group border-b border-hairline last:border-0 hover:bg-paper">
                {columns.map((c) => (
                  <td key={String(c.key)} className={`px-4 py-3 align-middle ${c.mono ? "font-mono text-[13px]" : ""}`}>
                    {c.render ? c.render(row) : String((row as Record<string, unknown>)[String(c.key)] ?? "—")}
                  </td>
                ))}
                {actions ? (
                  <td className="px-4 py-3 text-right opacity-0 transition group-hover:opacity-100">{actions(row)}</td>
                ) : null}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 2: StatCard**

`components/ui/StatCard.tsx`:

```tsx
export function StatCard({
  label,
  value,
  trend,
  highlight = false,
}: {
  label: string;
  value: string;
  trend?: { dir: "up" | "down" | "flat"; text: string };
  highlight?: boolean;
}) {
  const arrow = trend ? { up: "▲", down: "▼", flat: "—" }[trend.dir] : null;
  return (
    <div className={`rounded-card border bg-white p-4 ${highlight ? "border-voltage/60" : "border-hairline"}`}>
      <div className="text-xs uppercase tracking-wider text-ink/50">{label}</div>
      <div className="mt-2 font-display text-3xl font-semibold tabular tracking-tight">{value}</div>
      {trend ? (
        <div className="mt-1 text-xs text-ink/50">
          <span className="font-mono">{arrow}</span> {trend.text}
        </div>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 3: Drawer + ConfirmDialog**

`components/ui/Drawer.tsx`:

```tsx
"use client";
import { useEffect } from "react";

export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-ink/20" onClick={onClose} />
      <div className="relative h-full w-full max-w-md overflow-y-auto bg-paper shadow-sheet">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
          <button onClick={onClose} className="text-ink/50 hover:text-ink" aria-label="Close">✕</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
```

`components/ui/ConfirmDialog.tsx`:

```tsx
"use client";
import { Button } from "@/components/ui/Button";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-ink/20" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-card border border-hairline bg-paper p-5 shadow-sheet">
        <h3 className="font-display text-base font-semibold">{title}</h3>
        <p className="mt-2 text-sm text-ink/70">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Field set**

`components/ui/Field.tsx`:

```tsx
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="mb-4 block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-ink/60">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-ink/40">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "w-full rounded-control border border-hairline bg-white px-3 py-2 text-sm outline-none focus:border-voltage";
```

- [ ] **Step 5: Verify typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add components/ui/DataTable.tsx components/ui/StatCard.tsx components/ui/Drawer.tsx components/ui/ConfirmDialog.tsx components/ui/Field.tsx
git commit -m "feat(ui): DataTable, StatCard, Drawer, ConfirmDialog, Field primitives"
```

---

# Phase B — Schema & data

### Task B1: Schema — users rename, status, supplier_dsos

**Files:**
- Modify: `lib/db/schema.ts`
- Modify: `lib/types.ts`

- [ ] **Step 1: Add USER_STATUSES to types**

Append to `lib/types.ts`:

```ts
export const USER_STATUSES = [
  "active",
  "incomplete",
  "needs_info",
  "onboarding",
  "blocked",
] as const;
export type UserStatus = (typeof USER_STATUSES)[number];
```

- [ ] **Step 2: Rename customers→users + add status + join table**

In `lib/db/schema.ts`, replace the `customers` export with `users` (keep column names; add `status`) and add `supplierDsos`:

```ts
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  address: text("address").notNull(), // Lieferadresse
  billingAddress: text("billing_address"), // Rechnungsadresse
  status: text("status").notNull().default("active"), // active|incomplete|needs_info|onboarding|blocked
  supplierId: text("supplier_id")
    .notNull()
    .references(() => suppliers.id),
  maloId: text("malo_id")
    .notNull()
    .references(() => marketLocations.id),
});

export const supplierDsos = pgTable(
  "supplier_dsos",
  {
    supplierId: text("supplier_id").notNull().references(() => suppliers.id),
    dsoId: text("dso_id").notNull().references(() => dsos.id),
  },
  (t) => ({ pk: primaryKey({ columns: [t.supplierId, t.dsoId] }) }),
);
```

Add `primaryKey` to the import: `import { pgTable, text, integer, boolean, jsonb, timestamp, primaryKey } from "drizzle-orm/pg-core";`. The `cases.customerId` / `calls` FK columns stay named `customer_id` and now reference `users.id` — update those `.references(() => customers.id)` to `.references(() => users.id)`.

- [ ] **Step 3: Verify typecheck (will fail at import sites — expected next task)**

Run: `npm run typecheck`
Expected: errors in `lib/db/cases.ts`, `data/seed.ts`, `app/api/elevenlabs/webhook/route.ts`, `app/(app)/admin/page.tsx` referencing `customers`. Proceed to B2.

- [ ] **Step 4: Commit**

```bash
git add lib/db/schema.ts lib/types.ts
git commit -m "feat(db): rename customers->users, add status + supplier_dsos join"
```

---

### Task B2: Fix rename references

**Files:**
- Modify: `lib/db/cases.ts`, `app/api/elevenlabs/webhook/route.ts`, `data/seed.ts`

- [ ] **Step 1: Update imports/usages**

In `lib/db/cases.ts` and `app/api/elevenlabs/webhook/route.ts`: change the schema import `customers` → `users` and every `customers` table reference to `users`. Column access stays the same (e.g. `cases.customerId`). In `data/seed.ts`: import `users` instead of `customers`, insert into `users`, and add `status: "active"` to each row plus the new `supplierDsos` rows (added in B4).

- [ ] **Step 2: Verify typecheck**

Run: `npm run typecheck`
Expected: PASS (admin page handled in Phase D; if it still imports removed types, temporarily it reads `customers` from API — leave as-is, Phase D replaces it).

If `app/(app)/admin/page.tsx` errors, it is replaced in Task F2; for now change its `EntitiesResponse` field `customers` to `users` only if it blocks typecheck.

- [ ] **Step 3: Commit**

```bash
git add lib/db/cases.ts app/api/elevenlabs/webhook/route.ts data/seed.ts
git commit -m "refactor(db): point customer refs at users table"
```

---

### Task B3: Validation schemas

**Files:**
- Create: `lib/validation/entities.ts`

- [ ] **Step 1: Write Zod input schemas**

`lib/validation/entities.ts`:

```ts
import { z } from "zod";
import { USER_STATUSES } from "@/lib/types";

export const SupplierInput = z.object({
  name: z.string().min(1),
  phone: z.string().min(1),
  isSelf: z.boolean().default(false),
  dsoIds: z.array(z.string()).default([]),
});

export const DsoInput = z.object({
  name: z.string().min(1),
  phone: z.string().min(1),
  ivrMenu: z.array(z.object({ digit: z.string(), label: z.string() })).nullable().default(null),
});

export const MeterOperatorInput = z.object({
  name: z.string().min(1),
  phone: z.string().min(1),
});

export const UserInput = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  address: z.string().min(1),
  billingAddress: z.string().nullable().default(null),
  status: z.enum(USER_STATUSES).default("active"),
  supplierId: z.string().min(1),
  maloId: z.string().regex(/^\d{11}$/, "MaLo must be 11 digits"),
  maloAddress: z.string().min(1),
  meterNumber: z.string().min(1),
  meterOperatorId: z.string().min(1),
  meterStatus: z.enum(["active", "removed", "construction"]).default("active"),
});

export type SupplierInputT = z.infer<typeof SupplierInput>;
export type DsoInputT = z.infer<typeof DsoInput>;
export type MeterOperatorInputT = z.infer<typeof MeterOperatorInput>;
export type UserInputT = z.infer<typeof UserInput>;
```

- [ ] **Step 2: Verify typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add lib/validation/entities.ts
git commit -m "feat(settings): zod input schemas for entity CRUD"
```

---

### Task B4: Repository — pure guards (TDD)

**Files:**
- Create: `lib/db/guards.ts`
- Test: `lib/db/guards.test.ts`

These are pure functions so they are unit-testable without a DB. The DB-bound repository (B5) calls them.

- [ ] **Step 1: Write failing tests**

`lib/db/guards.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { dependencyBlock, allowedDsoIds } from "@/lib/db/guards";

describe("dependencyBlock", () => {
  it("blocks supplier delete when users reference it", () => {
    const msg = dependencyBlock("supplier", "sup-nomos", {
      users: [{ supplierId: "sup-nomos" }, { supplierId: "sup-enpal" }],
      cases: [],
      supplierDsos: [],
    });
    expect(msg).toMatch(/1 user/);
  });

  it("allows supplier delete when nothing references it", () => {
    const msg = dependencyBlock("supplier", "sup-x", {
      users: [{ supplierId: "sup-nomos" }],
      cases: [],
      supplierDsos: [],
    });
    expect(msg).toBeNull();
  });

  it("blocks dso delete when a supplier links it", () => {
    const msg = dependencyBlock("dso", "dso-1", {
      users: [],
      cases: [],
      supplierDsos: [{ supplierId: "s1", dsoId: "dso-1" }],
    });
    expect(msg).toMatch(/supplier/);
  });
});

describe("allowedDsoIds", () => {
  it("returns the dsoIds linked to the supplier", () => {
    const ids = allowedDsoIds("sup-nomos", [
      { supplierId: "sup-nomos", dsoId: "d1" },
      { supplierId: "sup-nomos", dsoId: "d2" },
      { supplierId: "sup-enpal", dsoId: "d3" },
    ]);
    expect(ids).toEqual(["d1", "d2"]);
  });
});
```

- [ ] **Step 2: Run tests, verify fail**

Run: `npx vitest run lib/db/guards.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement guards**

`lib/db/guards.ts`:

```ts
type EntityKind = "supplier" | "dso" | "meter_operator" | "user";

interface Refs {
  users: { supplierId: string; maloId?: string }[];
  cases: { customerId: string }[];
  supplierDsos: { supplierId: string; dsoId: string }[];
}

export function dependencyBlock(
  kind: EntityKind,
  id: string,
  refs: Refs,
): string | null {
  if (kind === "supplier") {
    const u = refs.users.filter((x) => x.supplierId === id).length;
    const links = refs.supplierDsos.filter((x) => x.supplierId === id).length;
    if (u > 0) return `Can't delete — ${u} user${u === 1 ? "" : "s"} reference this supplier.`;
    if (links > 0) return `Can't delete — supplier still links ${links} DSO${links === 1 ? "" : "s"}.`;
  }
  if (kind === "dso") {
    const links = refs.supplierDsos.filter((x) => x.dsoId === id).length;
    if (links > 0) return `Can't delete — ${links} supplier${links === 1 ? "" : "s"} link this DSO.`;
  }
  if (kind === "user") {
    const c = refs.cases.filter((x) => x.customerId === id).length;
    if (c > 0) return `Can't delete — ${c} case${c === 1 ? "" : "s"} reference this user.`;
  }
  return null;
}

export function allowedDsoIds(
  supplierId: string,
  links: { supplierId: string; dsoId: string }[],
): string[] {
  return links.filter((l) => l.supplierId === supplierId).map((l) => l.dsoId);
}
```

- [ ] **Step 4: Run tests, verify pass**

Run: `npx vitest run lib/db/guards.test.ts`
Expected: PASS (6 assertions).

- [ ] **Step 5: Commit**

```bash
git add lib/db/guards.ts lib/db/guards.test.ts
git commit -m "feat(settings): dependency-guard + inheritance pure logic (TDD)"
```

---

### Task B5: Repository — DB CRUD

**Files:**
- Create: `lib/db/entities.ts`

- [ ] **Step 1: Implement repository**

`lib/db/entities.ts` (uses Drizzle `db` and the guards):

```ts
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  suppliers, dsos, meterOperators, users, marketLocations, meters,
  supplierDsos, cases,
} from "@/lib/db/schema";
import { dependencyBlock } from "@/lib/db/guards";
import type {
  SupplierInputT, DsoInputT, MeterOperatorInputT, UserInputT,
} from "@/lib/validation/entities";

const rid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;

// ---- Suppliers ----
export async function createSupplier(input: SupplierInputT) {
  const id = rid("sup");
  await db.insert(suppliers).values({ id, name: input.name, phone: input.phone, isSelf: input.isSelf });
  if (input.dsoIds.length)
    await db.insert(supplierDsos).values(input.dsoIds.map((dsoId) => ({ supplierId: id, dsoId })));
  return { id };
}

export async function updateSupplier(id: string, input: SupplierInputT) {
  await db.update(suppliers).set({ name: input.name, phone: input.phone, isSelf: input.isSelf }).where(eq(suppliers.id, id));
  await db.delete(supplierDsos).where(eq(supplierDsos.supplierId, id));
  if (input.dsoIds.length)
    await db.insert(supplierDsos).values(input.dsoIds.map((dsoId) => ({ supplierId: id, dsoId })));
  return { id };
}

export async function deleteSupplier(id: string) {
  const refs = {
    users: await db.select({ supplierId: users.supplierId }).from(users),
    cases: [] as { customerId: string }[],
    supplierDsos: await db.select().from(supplierDsos),
  };
  const block = dependencyBlock("supplier", id, refs);
  if (block) throw new Error(block);
  await db.delete(suppliers).where(eq(suppliers.id, id));
}

// ---- DSOs ----
export async function createDso(input: DsoInputT) {
  const id = rid("dso");
  await db.insert(dsos).values({ id, name: input.name, phone: input.phone, ivrMenu: input.ivrMenu });
  return { id };
}
export async function updateDso(id: string, input: DsoInputT) {
  await db.update(dsos).set({ name: input.name, phone: input.phone, ivrMenu: input.ivrMenu }).where(eq(dsos.id, id));
  return { id };
}
export async function deleteDso(id: string) {
  const refs = { users: [], cases: [], supplierDsos: await db.select().from(supplierDsos) };
  const block = dependencyBlock("dso", id, refs);
  if (block) throw new Error(block);
  await db.delete(dsos).where(eq(dsos.id, id));
}

// ---- Meter operators ----
export async function createMeterOperator(input: MeterOperatorInputT) {
  const id = rid("mop");
  await db.insert(meterOperators).values({ id, name: input.name, phone: input.phone });
  return { id };
}
export async function updateMeterOperator(id: string, input: MeterOperatorInputT) {
  await db.update(meterOperators).set({ name: input.name, phone: input.phone }).where(eq(meterOperators.id, id));
  return { id };
}
export async function deleteMeterOperator(id: string) {
  await db.delete(meterOperators).where(eq(meterOperators.id, id));
}

// ---- Users (upserts nested MaLo + meter) ----
export async function createUser(input: UserInputT) {
  const id = rid("usr");
  await upsertGrid(input);
  await db.insert(users).values({
    id, name: input.name, email: input.email, address: input.address,
    billingAddress: input.billingAddress, status: input.status,
    supplierId: input.supplierId, maloId: input.maloId,
  });
  return { id };
}
export async function updateUser(id: string, input: UserInputT) {
  await upsertGrid(input);
  await db.update(users).set({
    name: input.name, email: input.email, address: input.address,
    billingAddress: input.billingAddress, status: input.status,
    supplierId: input.supplierId, maloId: input.maloId,
  }).where(eq(users.id, id));
  return { id };
}
export async function deleteUser(id: string) {
  const refs = {
    users: [], supplierDsos: [],
    cases: await db.select({ customerId: cases.customerId }).from(cases),
  };
  const block = dependencyBlock("user", id, refs);
  if (block) throw new Error(block);
  await db.delete(users).where(eq(users.id, id));
}

async function upsertGrid(input: UserInputT) {
  const malo = await db.select().from(marketLocations).where(eq(marketLocations.id, input.maloId));
  // MaLo's DSO = the user's supplier's first linked DSO (constrained in the form).
  const links = await db.select().from(supplierDsos).where(eq(supplierDsos.supplierId, input.supplierId));
  const dsoId = links[0]?.dsoId ?? (await db.select().from(dsos))[0]?.id;
  if (malo.length === 0) {
    await db.insert(marketLocations).values({ id: input.maloId, address: input.maloAddress, dsoId });
  } else {
    await db.update(marketLocations).set({ address: input.maloAddress }).where(eq(marketLocations.id, input.maloId));
  }
  const meter = await db.select().from(meters).where(eq(meters.meterNumber, input.meterNumber));
  if (meter.length === 0) {
    await db.insert(meters).values({
      meterNumber: input.meterNumber, maloId: input.maloId,
      meterOperatorId: input.meterOperatorId, status: input.meterStatus,
    });
  } else {
    await db.update(meters).set({
      maloId: input.maloId, meterOperatorId: input.meterOperatorId, status: input.meterStatus,
    }).where(eq(meters.meterNumber, input.meterNumber));
  }
}

// ---- Status→case bridge ----
export async function createCaseFromUser(userId: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u) throw new Error("User not found");
  const links = await db.select().from(supplierDsos).where(eq(supplierDsos.supplierId, u.supplierId));
  const dsoId = links[0]?.dsoId ?? null;
  const id = rid("case");
  await db.insert(cases).values({
    id, customerId: u.id,
    intent: u.status === "needs_info" ? "missing_info" : "registration_failure",
    source: "system",
    title: `Resolve missing info for ${u.name}`,
    priority: "high", status: "open",
    currentCounterpartyType: "dso", currentCounterpartyId: dsoId,
    registrationStatus: "failed",
  });
  return { id };
}
```

- [ ] **Step 2: Verify typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add lib/db/entities.ts
git commit -m "feat(settings): DB CRUD repository for entities + status->case bridge"
```

---

### Task B6: Fixtures + seed update

**Files:**
- Modify: `data/fixtures.ts`, `data/seed.ts`

- [ ] **Step 1: Add status to user fixtures + supplier_dsos seed data**

In `data/fixtures.ts`: rename `CustomerFixture`→`UserFixture` (or keep type name, add field) and add `status: "active"` to each customer/user fixture object. Add an exported `supplierDsoLinks: { supplierId: string; dsoId: string }[]` deriving each supplier→DSO pair from the existing fixtures (each fixture already pairs a supplier with a DSO via the MaLo).

In `data/seed.ts`: insert `status` on each user row and `db.insert(supplierDsos).values(supplierDsoLinks)` after suppliers + dsos are inserted. Deduplicate links before insert.

- [ ] **Step 2: Verify typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add data/fixtures.ts data/seed.ts
git commit -m "feat(data): seed user status + supplier_dsos links"
```

---

# Phase C — Settings API

### Task C1: Suppliers + DSOs + Meter Operators routes

**Files:**
- Create: `app/api/admin/suppliers/route.ts`, `app/api/admin/suppliers/[id]/route.ts`
- Create: `app/api/admin/dsos/route.ts`, `app/api/admin/dsos/[id]/route.ts`
- Create: `app/api/admin/meter-operators/route.ts`, `app/api/admin/meter-operators/[id]/route.ts`

- [ ] **Step 1: Suppliers route (collection)**

`app/api/admin/suppliers/route.ts`:

```ts
import { NextResponse } from "next/server";
import { SupplierInput } from "@/lib/validation/entities";
import { createSupplier } from "@/lib/db/entities";

export async function POST(req: Request) {
  const parsed = SupplierInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  try {
    return NextResponse.json(await createSupplier(parsed.data));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
```

`app/api/admin/suppliers/[id]/route.ts`:

```ts
import { NextResponse } from "next/server";
import { SupplierInput } from "@/lib/validation/entities";
import { updateSupplier, deleteSupplier } from "@/lib/db/entities";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = SupplierInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await updateSupplier(id, parsed.data));
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await deleteSupplier(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 409 });
  }
}
```

- [ ] **Step 2: DSOs routes**

`app/api/admin/dsos/route.ts` — same shape as suppliers collection but `DsoInput` + `createDso`.
`app/api/admin/dsos/[id]/route.ts` — same shape but `DsoInput`, `updateDso`, `deleteDso`.

```ts
// app/api/admin/dsos/route.ts
import { NextResponse } from "next/server";
import { DsoInput } from "@/lib/validation/entities";
import { createDso } from "@/lib/db/entities";

export async function POST(req: Request) {
  const parsed = DsoInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await createDso(parsed.data));
}
```

```ts
// app/api/admin/dsos/[id]/route.ts
import { NextResponse } from "next/server";
import { DsoInput } from "@/lib/validation/entities";
import { updateDso, deleteDso } from "@/lib/db/entities";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = DsoInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await updateDso(id, parsed.data));
}
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try { await deleteDso(id); return NextResponse.json({ ok: true }); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 409 }); }
}
```

- [ ] **Step 3: Meter operators routes**

`app/api/admin/meter-operators/route.ts` and `[id]/route.ts` — identical shape using `MeterOperatorInput` + `createMeterOperator`/`updateMeterOperator`/`deleteMeterOperator` (delete never blocks).

```ts
// app/api/admin/meter-operators/route.ts
import { NextResponse } from "next/server";
import { MeterOperatorInput } from "@/lib/validation/entities";
import { createMeterOperator } from "@/lib/db/entities";

export async function POST(req: Request) {
  const parsed = MeterOperatorInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await createMeterOperator(parsed.data));
}
```

```ts
// app/api/admin/meter-operators/[id]/route.ts
import { NextResponse } from "next/server";
import { MeterOperatorInput } from "@/lib/validation/entities";
import { updateMeterOperator, deleteMeterOperator } from "@/lib/db/entities";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = MeterOperatorInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await updateMeterOperator(id, parsed.data));
}
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await deleteMeterOperator(id);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 4: Verify build**

Run: `npm run build`
Expected: PASS; new routes compile.

- [ ] **Step 5: Commit**

```bash
git add app/api/admin/suppliers app/api/admin/dsos app/api/admin/meter-operators
git commit -m "feat(settings): CRUD routes for suppliers, dsos, meter operators"
```

---

### Task C2: Users routes + create-case bridge

**Files:**
- Create: `app/api/admin/users/route.ts`, `app/api/admin/users/[id]/route.ts`, `app/api/admin/users/[id]/create-case/route.ts`

- [ ] **Step 1: Users collection + item**

`app/api/admin/users/route.ts`:

```ts
import { NextResponse } from "next/server";
import { UserInput } from "@/lib/validation/entities";
import { createUser } from "@/lib/db/entities";

export async function POST(req: Request) {
  const parsed = UserInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await createUser(parsed.data));
}
```

`app/api/admin/users/[id]/route.ts`:

```ts
import { NextResponse } from "next/server";
import { UserInput } from "@/lib/validation/entities";
import { updateUser, deleteUser } from "@/lib/db/entities";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = UserInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await updateUser(id, parsed.data));
}
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try { await deleteUser(id); return NextResponse.json({ ok: true }); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 409 }); }
}
```

- [ ] **Step 2: create-case bridge route**

`app/api/admin/users/[id]/create-case/route.ts`:

```ts
import { NextResponse } from "next/server";
import { createCaseFromUser } from "@/lib/db/entities";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try { return NextResponse.json(await createCaseFromUser(id)); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 400 }); }
}
```

- [ ] **Step 3: Extend bulk read to include supplier_dsos + user status**

In `lib/db/cases.ts` `listEntities()` (the function backing `/api/admin/entities`), add `supplierDsos` to the returned object and ensure `users` rows include `status`. Add `users` key (replacing `customers`) to the response shape.

- [ ] **Step 4: Verify build**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/api/admin/users lib/db/cases.ts
git commit -m "feat(settings): user CRUD + status->case bridge + entities read"
```

---

# Phase D — Settings UI

### Task D1: Settings shell + sub-nav + data fetch

**Files:**
- Create: `app/(app)/settings/page.tsx`, `components/settings/SettingsNav.tsx`
- Delete later: `app/(app)/admin/page.tsx` (handled in F2)

- [ ] **Step 1: Settings page (server) fetches entities, renders client shell**

`app/(app)/settings/page.tsx`:

```tsx
import { headers } from "next/headers";
import { SettingsClient } from "@/components/settings/SettingsClient";

export const dynamic = "force-dynamic";

async function fetchEntities() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = host ? `${proto}://${host}` : "";
  const res = await fetch(`${base}/api/admin/entities`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

export default async function SettingsPage() {
  const data = await fetchEntities();
  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-ink/50">Suppliers, DSOs, meter operators &amp; users.</p>
      </header>
      {data ? <SettingsClient data={data} /> : (
        <div className="rounded-card border border-hairline bg-white p-10 text-center text-sm text-ink/50">
          Could not load entities. Seed the database and reload.
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Build verify (SettingsClient stubbed next task)**

Create a temporary stub `components/settings/SettingsClient.tsx` exporting `export function SettingsClient() { return null; }` so the build passes; replaced in D2.

Run: `npm run build`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add app/(app)/settings/page.tsx components/settings/SettingsClient.tsx
git commit -m "feat(settings): settings page shell + entity fetch"
```

---

### Task D2: SettingsClient — tabbed entity panels with tables

**Files:**
- Modify: `components/settings/SettingsClient.tsx`
- Create: `components/settings/EntityActions.tsx`

- [ ] **Step 1: Implement SettingsClient**

`components/settings/SettingsClient.tsx` (client): holds tab state, renders the active entity's `DataTable`, an "Add" button, and the relevant form drawer. Includes `useRouter().refresh()` after mutations for optimistic reload.

```tsx
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { StatusPill } from "@/components/ui/StatusPill";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SupplierForm } from "@/components/settings/SupplierForm";
import { DsoForm } from "@/components/settings/DsoForm";
import { MeterOperatorForm } from "@/components/settings/MeterOperatorForm";
import { UserForm } from "@/components/settings/UserForm";

const TABS = ["Suppliers", "DSOs", "Meter Operators", "Users"] as const;
type Tab = (typeof TABS)[number];

export function SettingsClient({ data }: { data: any }) {
  const [tab, setTab] = useState<Tab>("Suppliers");
  const [editing, setEditing] = useState<any | null>(null);
  const [adding, setAdding] = useState(false);
  const [del, setDel] = useState<{ url: string; label: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();

  const linksFor = (sid: string) =>
    (data.supplierDsos ?? []).filter((l: any) => l.supplierId === sid).map((l: any) => l.dsoId);

  async function confirmDelete() {
    if (!del) return;
    const res = await fetch(del.url, { method: "DELETE" });
    if (!res.ok) { const j = await res.json(); setErr(j.error); }
    setDel(null);
    router.refresh();
  }

  return (
    <div>
      <div className="mb-4 flex gap-1 border-b border-hairline">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === t ? "border-voltage font-medium" : "border-transparent text-ink/50 hover:text-ink"}`}>
            {t}
          </button>
        ))}
        <div className="ml-auto self-center">
          <Button variant="primary" onClick={() => setAdding(true)}>+ Add</Button>
        </div>
      </div>

      {err ? <div className="mb-3 rounded-control border border-escalate/40 bg-escalate/5 px-3 py-2 text-sm text-escalate">{err}</div> : null}

      {tab === "Suppliers" && (
        <DataTable rows={data.suppliers} rowKey={(r: any) => r.id}
          columns={[
            { key: "name", label: "Name" },
            { key: "phone", label: "Phone", mono: true },
            { key: "isSelf", label: "Self", render: (r: any) => (r.isSelf ? <Chip tone="voltage">Nomos</Chip> : "—") },
            { key: "dsos", label: "DSOs", render: (r: any) => <span className="text-ink/60">{linksFor(r.id).length}</span> },
          ]}
          actions={(r: any) => (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEditing({ ...r, dsoIds: linksFor(r.id) })}>Edit</Button>
              <Button variant="danger" onClick={() => setDel({ url: `/api/admin/suppliers/${r.id}`, label: r.name })}>Delete</Button>
            </div>
          )} />
      )}

      {/* DSOs, Meter Operators, Users tabs follow the same table+actions pattern,
          each pointing at /api/admin/<entity>/<id> for delete and its own form. */}
      {tab === "DSOs" && (
        <DataTable rows={data.dsos} rowKey={(r: any) => r.id}
          columns={[{ key: "name", label: "Name" }, { key: "phone", label: "Phone", mono: true }]}
          actions={(r: any) => (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEditing(r)}>Edit</Button>
              <Button variant="danger" onClick={() => setDel({ url: `/api/admin/dsos/${r.id}`, label: r.name })}>Delete</Button>
            </div>
          )} />
      )}
      {tab === "Meter Operators" && (
        <DataTable rows={data.meterOperators} rowKey={(r: any) => r.id}
          columns={[{ key: "name", label: "Name" }, { key: "phone", label: "Phone", mono: true }]}
          actions={(r: any) => (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEditing(r)}>Edit</Button>
              <Button variant="danger" onClick={() => setDel({ url: `/api/admin/meter-operators/${r.id}`, label: r.name })}>Delete</Button>
            </div>
          )} />
      )}
      {tab === "Users" && (
        <DataTable rows={data.users} rowKey={(r: any) => r.id}
          columns={[
            { key: "name", label: "Name" },
            { key: "status", label: "Status", render: (r: any) => <StatusPill status={r.status} /> },
            { key: "supplierId", label: "Supplier", mono: true },
            { key: "maloId", label: "MaLo", mono: true },
          ]}
          actions={(r: any) => (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEditing(r)}>Edit</Button>
              <Button variant="danger" onClick={() => setDel({ url: `/api/admin/users/${r.id}`, label: r.name })}>Delete</Button>
            </div>
          )} />
      )}

      {/* Forms */}
      {(adding || editing) && tab === "Suppliers" && (
        <SupplierForm dsos={data.dsos} initial={editing} onDone={() => { setAdding(false); setEditing(null); router.refresh(); }} onClose={() => { setAdding(false); setEditing(null); }} />
      )}
      {(adding || editing) && tab === "DSOs" && (
        <DsoForm initial={editing} onDone={() => { setAdding(false); setEditing(null); router.refresh(); }} onClose={() => { setAdding(false); setEditing(null); }} />
      )}
      {(adding || editing) && tab === "Meter Operators" && (
        <MeterOperatorForm initial={editing} onDone={() => { setAdding(false); setEditing(null); router.refresh(); }} onClose={() => { setAdding(false); setEditing(null); }} />
      )}
      {(adding || editing) && tab === "Users" && (
        <UserForm suppliers={data.suppliers} dsos={data.dsos} meterOperators={data.meterOperators} supplierDsos={data.supplierDsos ?? []} initial={editing} onDone={() => { setAdding(false); setEditing(null); router.refresh(); }} onClose={() => { setAdding(false); setEditing(null); }} />
      )}

      <ConfirmDialog open={!!del} title="Delete entity"
        message={`Delete "${del?.label}"? This can't be undone.`}
        onConfirm={confirmDelete} onClose={() => setDel(null)} />
    </div>
  );
}
```

- [ ] **Step 2: Build verify (forms stubbed next tasks)**

Create stub form components returning `null` for `SupplierForm`, `DsoForm`, `MeterOperatorForm`, `UserForm` so the build passes (replaced D3–D4).

Run: `npm run build`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add components/settings/SettingsClient.tsx components/settings/SupplierForm.tsx components/settings/DsoForm.tsx components/settings/MeterOperatorForm.tsx components/settings/UserForm.tsx
git commit -m "feat(settings): tabbed entity tables with edit/delete actions"
```

---

### Task D3: Supplier / DSO / Meter Operator forms

**Files:**
- Modify: `components/settings/SupplierForm.tsx`, `components/settings/DsoForm.tsx`, `components/settings/MeterOperatorForm.tsx`
- Create: `components/settings/DsoMultiSelect.tsx`

- [ ] **Step 1: DsoMultiSelect (chip multi-select)**

`components/settings/DsoMultiSelect.tsx`:

```tsx
"use client";
import { Chip } from "@/components/ui/Chip";

export function DsoMultiSelect({
  dsos, selected, onChange,
}: {
  dsos: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div className="flex flex-wrap gap-2">
      {dsos.map((d) => {
        const on = selected.includes(d.id);
        return (
          <button key={d.id} type="button" onClick={() => toggle(d.id)}
            className={`rounded-full border px-2.5 py-0.5 text-xs ${on ? "border-voltage bg-voltage/10" : "border-hairline text-ink/60"}`}>
            {d.name}
          </button>
        );
      })}
      {dsos.length === 0 ? <span className="text-xs text-ink/40">No DSOs yet — create one first.</span> : null}
    </div>
  );
}
```

- [ ] **Step 2: SupplierForm (drawer)**

`components/settings/SupplierForm.tsx`:

```tsx
"use client";
import { useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { Field, inputClass } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { DsoMultiSelect } from "@/components/settings/DsoMultiSelect";

export function SupplierForm({ dsos, initial, onDone, onClose }: any) {
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [isSelf, setIsSelf] = useState(initial?.isSelf ?? false);
  const [dsoIds, setDsoIds] = useState<string[]>(initial?.dsoIds ?? []);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const url = initial?.id ? `/api/admin/suppliers/${initial.id}` : "/api/admin/suppliers";
    await fetch(url, { method: initial?.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone, isSelf, dsoIds }) });
    setBusy(false); onDone();
  }

  return (
    <Drawer open onClose={onClose} title={initial?.id ? "Edit supplier" : "New supplier"}>
      <Field label="Name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Phone"><input className={`${inputClass} font-mono`} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
      <Field label="Is Nomos (self)">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isSelf} onChange={(e) => setIsSelf(e.target.checked)} /> This supplier is us</label>
      </Field>
      <Field label="DSO regions served" hint="Users under this supplier inherit these DSOs.">
        <DsoMultiSelect dsos={dsos} selected={dsoIds} onChange={setDsoIds} />
      </Field>
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy || !name} onClick={save}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </Drawer>
  );
}
```

- [ ] **Step 3: DsoForm + MeterOperatorForm**

`components/settings/DsoForm.tsx`:

```tsx
"use client";
import { useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { Field, inputClass } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";

export function DsoForm({ initial, onDone, onClose }: any) {
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const url = initial?.id ? `/api/admin/dsos/${initial.id}` : "/api/admin/dsos";
    await fetch(url, { method: initial?.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone, ivrMenu: null }) });
    setBusy(false); onDone();
  }
  return (
    <Drawer open onClose={onClose} title={initial?.id ? "Edit DSO" : "New DSO"}>
      <Field label="Name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Phone"><input className={`${inputClass} font-mono`} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy || !name} onClick={save}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </Drawer>
  );
}
```

`components/settings/MeterOperatorForm.tsx` — identical to `DsoForm` but title "meter operator", URL `/api/admin/meter-operators`, body `{ name, phone }` (no ivrMenu).

- [ ] **Step 4: Build verify**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/settings/SupplierForm.tsx components/settings/DsoForm.tsx components/settings/MeterOperatorForm.tsx components/settings/DsoMultiSelect.tsx
git commit -m "feat(settings): supplier (with DSO multi-select), dso, meter-operator forms"
```

---

### Task D4: UserForm with nested grid + status→case

**Files:**
- Modify: `components/settings/UserForm.tsx`

- [ ] **Step 1: Implement UserForm**

`components/settings/UserForm.tsx`:

```tsx
"use client";
import { useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { Field, inputClass } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { allowedDsoIds } from "@/lib/db/guards";

const STATUSES = ["active", "incomplete", "needs_info", "onboarding", "blocked"];

export function UserForm({ suppliers, dsos, meterOperators, supplierDsos, initial, onDone, onClose }: any) {
  const [f, setF] = useState({
    name: initial?.name ?? "", email: initial?.email ?? "", address: initial?.address ?? "",
    billingAddress: initial?.billingAddress ?? "", status: initial?.status ?? "active",
    supplierId: initial?.supplierId ?? suppliers[0]?.id ?? "",
    maloId: initial?.maloId ?? "", maloAddress: initial?.maloAddress ?? "",
    meterNumber: initial?.meterNumber ?? "", meterOperatorId: initial?.meterOperatorId ?? meterOperators[0]?.id ?? "",
    meterStatus: initial?.meterStatus ?? "active",
  });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((s) => ({ ...s, [k]: v }));

  const dsoIds = allowedDsoIds(f.supplierId, supplierDsos);
  const allowedDsos = dsos.filter((d: any) => dsoIds.includes(d.id));

  async function save() {
    setBusy(true);
    const url = initial?.id ? `/api/admin/users/${initial.id}` : "/api/admin/users";
    const res = await fetch(url, { method: initial?.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, billingAddress: f.billingAddress || null }) });
    setBusy(false);
    if (res.ok) onDone();
  }

  async function makeCase() {
    if (!initial?.id) return;
    await fetch(`/api/admin/users/${initial.id}/create-case`, { method: "POST" });
    onDone();
  }

  return (
    <Drawer open onClose={onClose} title={initial?.id ? "Edit user" : "New user"}>
      <Field label="Name"><input className={inputClass} value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
      <Field label="Email"><input className={inputClass} value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
      <Field label="Address (Lieferadresse)"><input className={inputClass} value={f.address} onChange={(e) => set("address", e.target.value)} /></Field>
      <Field label="Billing address (Rechnungsadresse)"><input className={inputClass} value={f.billingAddress} onChange={(e) => set("billingAddress", e.target.value)} /></Field>

      <Field label="Supplier" hint="DSO options below are constrained to this supplier.">
        <select className={inputClass} value={f.supplierId} onChange={(e) => set("supplierId", e.target.value)}>
          {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      <Field label="DSO (inherited)">
        <select className={inputClass} disabled={allowedDsos.length === 0}>
          {allowedDsos.length === 0 ? <option>— supplier has no DSO regions —</option> : allowedDsos.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </Field>
      <Field label="Status">
        <select className={inputClass} value={f.status} onChange={(e) => set("status", e.target.value)}>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
        </select>
      </Field>

      <div className="my-4 rounded-card border border-hairline bg-white p-3">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/50">Grid connection</div>
        <Field label="MaLo (11 digits)"><input className={`${inputClass} font-mono`} value={f.maloId} onChange={(e) => set("maloId", e.target.value)} placeholder="50312478901" /></Field>
        <Field label="MaLo address"><input className={inputClass} value={f.maloAddress} onChange={(e) => set("maloAddress", e.target.value)} /></Field>
        <Field label="Meter number"><input className={`${inputClass} font-mono`} value={f.meterNumber} onChange={(e) => set("meterNumber", e.target.value)} /></Field>
        <Field label="Meter operator">
          <select className={inputClass} value={f.meterOperatorId} onChange={(e) => set("meterOperatorId", e.target.value)}>
            {meterOperators.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <Field label="Meter status">
          <select className={inputClass} value={f.meterStatus} onChange={(e) => set("meterStatus", e.target.value)}>
            {["active", "removed", "construction"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
      </div>

      {initial?.id && (f.status === "incomplete" || f.status === "needs_info") ? (
        <Button variant="primary" className="mb-3 w-full" onClick={makeCase}>Create case from missing info →</Button>
      ) : null}

      <div className="mt-2 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy || !f.name} onClick={save}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </Drawer>
  );
}
```

- [ ] **Step 2: Build verify**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add components/settings/UserForm.tsx
git commit -m "feat(settings): user form with nested grid connection + status->case"
```

---

# Phase E — Dashboard

### Task E1: KPI computation (TDD)

**Files:**
- Create: `lib/dashboard/kpis.ts`
- Test: `lib/dashboard/kpis.test.ts`

- [ ] **Step 1: Write failing tests**

`lib/dashboard/kpis.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { computeKpis } from "@/lib/dashboard/kpis";

const cases = [
  { status: "closed" }, { status: "closed" }, { status: "open" },
  { status: "waiting" }, { status: "needs_human" },
];
const calls = [
  { createdAt: "2026-06-21T08:00:00Z", scorecard: { maloReadbackCorrect: true, helgaScore: 9 } },
  { createdAt: "2026-06-21T09:00:00Z", scorecard: { maloReadbackCorrect: false, helgaScore: 7 } },
  { createdAt: "2026-06-20T09:00:00Z", scorecard: { maloReadbackCorrect: true, helgaScore: 8 } },
];

describe("computeKpis", () => {
  it("resolution rate = closed / total", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.resolutionRate).toBe(40); // 2/5
  });
  it("readback accuracy over scored calls", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.readbackAccuracy).toBe(67); // 2/3 rounded
  });
  it("avg helga over scored calls", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.avgHelga).toBe(8); // (9+7+8)/3
  });
  it("calls today counts only today's", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.callsToday).toBe(2);
  });
  it("open count", () => {
    const k = computeKpis(cases, calls, "2026-06-21");
    expect(k.openCount).toBe(1);
  });
});
```

- [ ] **Step 2: Run, verify fail**

Run: `npx vitest run lib/dashboard/kpis.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`lib/dashboard/kpis.ts`:

```ts
interface CaseLike { status: string }
interface CallLike { createdAt: string | Date; scorecard?: { maloReadbackCorrect?: boolean; helgaScore?: number | null } | null }

export interface Kpis {
  resolutionRate: number;
  avgHelga: number | null;
  readbackAccuracy: number | null;
  callsToday: number;
  openCount: number;
}

const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));
const dayOf = (d: string | Date) => new Date(d).toISOString().slice(0, 10);

export function computeKpis(cases: CaseLike[], calls: CallLike[], today: string): Kpis {
  const total = cases.length;
  const closed = cases.filter((c) => c.status === "closed").length;
  const scored = calls.filter((c) => c.scorecard);
  const readback = scored.filter((c) => c.scorecard?.maloReadbackCorrect).length;
  const helgas = scored.map((c) => c.scorecard?.helgaScore).filter((x): x is number => typeof x === "number");
  return {
    resolutionRate: pct(closed, total),
    avgHelga: helgas.length ? Math.round(helgas.reduce((a, b) => a + b, 0) / helgas.length) : null,
    readbackAccuracy: scored.length ? pct(readback, scored.length) : null,
    callsToday: calls.filter((c) => dayOf(c.createdAt) === today).length,
    openCount: cases.filter((c) => c.status === "open").length,
  };
}
```

- [ ] **Step 4: Run, verify pass**

Run: `npx vitest run lib/dashboard/kpis.test.ts`
Expected: PASS (5 assertions).

- [ ] **Step 5: Commit**

```bash
git add lib/dashboard/kpis.ts lib/dashboard/kpis.test.ts
git commit -m "feat(dashboard): KPI computation (TDD)"
```

---

### Task E2: /api/dashboard aggregate

**Files:**
- Create: `app/api/dashboard/route.ts`

- [ ] **Step 1: Implement aggregate**

`app/api/dashboard/route.ts`:

```ts
import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { cases, calls, reminders } from "@/lib/db/schema";
import { computeKpis } from "@/lib/dashboard/kpis";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const allCases = await db.select().from(cases);
    const recentCalls = await db.select().from(calls).orderBy(desc(calls.createdAt)).limit(8);
    const needsHuman = allCases.filter((c) => c.status === "needs_human");
    const live = allCases.filter((c) => c.status === "calling");
    const pendingReminders = await db.select().from(reminders).where(eq(reminders.status, "pending"));
    const today = new Date().toISOString().slice(0, 10);
    const kpis = computeKpis(
      allCases.map((c) => ({ status: c.status })),
      recentCalls.map((c) => ({ createdAt: c.createdAt, scorecard: c.scorecard as any })),
      today,
    );
    return NextResponse.json({
      needsHuman: needsHuman.map((c) => ({ id: c.id, title: c.title })),
      live: live.map((c) => ({ id: c.id, title: c.title, counterparty: c.currentCounterpartyType })),
      reminders: pendingReminders.map((r) => ({ id: r.id, caseId: r.caseId, reason: r.reason })),
      kpis,
      recentCalls: recentCalls.map((c) => ({
        id: c.id, caseId: c.caseId, counterparty: c.counterpartyType,
        scorecard: c.scorecard,
      })),
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
```

- [ ] **Step 2: Build verify**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add app/api/dashboard/route.ts
git commit -m "feat(dashboard): /api/dashboard aggregate endpoint"
```

---

### Task E3: Dashboard components

**Files:**
- Create: `components/dashboard/NeedsHumanCard.tsx`, `LiveNowCard.tsx`, `KpiStrip.tsx`, `RecentCalls.tsx`

- [ ] **Step 1: NeedsHumanCard + LiveNowCard**

`components/dashboard/NeedsHumanCard.tsx`:

```tsx
import Link from "next/link";

export function NeedsHumanCard({ items }: { items: { id: string; title: string }[] }) {
  if (items.length === 0)
    return (
      <div className="rounded-card border border-hairline bg-white p-4">
        <div className="text-xs uppercase tracking-wider text-ink/50">Needs human</div>
        <div className="mt-2 font-display text-lg">All clear ✓</div>
      </div>
    );
  return (
    <div className="rounded-card border border-escalate/50 bg-escalate/5 p-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-escalate">⚠ Needs human · {items.length}</div>
      <ul className="mt-2 space-y-1">
        {items.map((c) => (
          <li key={c.id}><Link href={`/cases/${c.id}`} className="text-sm hover:underline">{c.title}</Link></li>
        ))}
      </ul>
    </div>
  );
}
```

`components/dashboard/LiveNowCard.tsx`:

```tsx
import Link from "next/link";
import { LivePulse } from "@/components/ui/LivePulse";
import { Button } from "@/components/ui/Button";

export function LiveNowCard({ items }: { items: { id: string; title: string; counterparty: string | null }[] }) {
  return (
    <div className="rounded-card border border-hairline bg-white p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-ink/50">
        {items.length > 0 ? <LivePulse /> : null} Live now
      </div>
      {items.length === 0 ? (
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm text-ink/50">No active calls</span>
          <Link href="/cases"><Button variant="primary">Start a case</Button></Link>
        </div>
      ) : (
        <ul className="mt-2 space-y-1">
          {items.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-sm">
              <LivePulse />
              <Link href={`/cases/${c.id}`} className="hover:underline">{c.title}</Link>
              <span className="font-mono text-xs text-ink/40">→ {c.counterparty ?? "?"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 2: KpiStrip + RecentCalls**

`components/dashboard/KpiStrip.tsx`:

```tsx
import { StatCard } from "@/components/ui/StatCard";
import type { Kpis } from "@/lib/dashboard/kpis";

export function KpiStrip({ kpis }: { kpis: Kpis }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <StatCard label="Resolution" value={`${kpis.resolutionRate}%`} />
      <StatCard label="Avg Helga" value={kpis.avgHelga == null ? "—" : `${kpis.avgHelga}/10`} />
      <StatCard label="Readback acc" value={kpis.readbackAccuracy == null ? "—" : `${kpis.readbackAccuracy}%`} highlight />
      <StatCard label="Calls today" value={String(kpis.callsToday)} />
      <StatCard label="Open cases" value={String(kpis.openCount)} />
    </div>
  );
}
```

`components/dashboard/RecentCalls.tsx`:

```tsx
import Link from "next/link";
import { Chip } from "@/components/ui/Chip";

function chip(ok: boolean | undefined, label: string) {
  return <Chip tone={ok ? "voltage" : "escalate"}>{ok ? "✓" : "✗"} {label}</Chip>;
}

export function RecentCalls({ calls }: { calls: any[] }) {
  return (
    <div className="rounded-card border border-hairline bg-white">
      <div className="border-b border-hairline px-4 py-2.5 text-xs uppercase tracking-wider text-ink/50">Recent calls</div>
      {calls.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-ink/40">No calls yet.</div>
      ) : (
        <ul>
          {calls.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 border-b border-hairline px-4 py-3 last:border-0">
              <span className="font-mono text-xs text-ink/60">{c.caseId}</span>
              <span className="text-xs text-ink/40">· {c.counterparty}</span>
              {c.scorecard ? (
                <span className="flex flex-wrap gap-1.5">
                  {chip(c.scorecard.disclosedAiFirst, "disclosure")}
                  {chip(c.scorecard.maloReadbackCorrect, "readback")}
                  {chip(c.scorecard.hasDiagnosis, "diagnosis")}
                  {chip(c.scorecard.hasNextStep, "next-step")}
                </span>
              ) : <span className="text-xs text-ink/40">unscored</span>}
              <Link href={`/calls/${c.id}`} className="ml-auto text-xs text-ink/60 hover:underline">Call Review →</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Build verify**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add components/dashboard/NeedsHumanCard.tsx components/dashboard/LiveNowCard.tsx components/dashboard/KpiStrip.tsx components/dashboard/RecentCalls.tsx
git commit -m "feat(dashboard): needs-human, live-now, KPI strip, recent calls"
```

---

### Task E4: Dashboard page with live polling

**Files:**
- Create: `components/dashboard/DashboardClient.tsx`, `app/(app)/page.tsx`

- [ ] **Step 1: DashboardClient (polls every 4s, pauses when hidden)**

`components/dashboard/DashboardClient.tsx`:

```tsx
"use client";
import { useEffect, useState } from "react";
import { NeedsHumanCard } from "@/components/dashboard/NeedsHumanCard";
import { LiveNowCard } from "@/components/dashboard/LiveNowCard";
import { KpiStrip } from "@/components/dashboard/KpiStrip";
import { RecentCalls } from "@/components/dashboard/RecentCalls";

export function DashboardClient({ initial }: { initial: any }) {
  const [data, setData] = useState(initial);

  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok && active) setData(await res.json());
    }
    const t = setInterval(tick, 4000);
    return () => { active = false; clearInterval(t); };
  }, []);

  if (!data) return <div className="text-sm text-ink/50">No data — seed the database.</div>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <NeedsHumanCard items={data.needsHuman} />
        <LiveNowCard items={data.live} />
      </div>
      <KpiStrip kpis={data.kpis} />
      <RecentCalls calls={data.recentCalls} />
    </div>
  );
}
```

- [ ] **Step 2: Dashboard page (server, fetches initial)**

`app/(app)/page.tsx`:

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
  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-ink/50">Live pulse of the autonomous fleet.</p>
      </header>
      <DashboardClient initial={initial} />
    </div>
  );
}
```

- [ ] **Step 3: Build verify**

Run: `npm run build`
Expected: PASS; `/` renders the dashboard.

- [ ] **Step 4: Commit**

```bash
git add components/dashboard/DashboardClient.tsx app/(app)/page.tsx
git commit -m "feat(dashboard): command-center page with 4s live polling"
```

---

# Phase F — Nav, redirects, re-skin

### Task F1: App nav

**Files:**
- Modify: `app/(app)/layout.tsx`

- [ ] **Step 1: Update nav (Dashboard · Cases · Settings, voltage active state)**

Replace `NAV` and nav markup in `app/(app)/layout.tsx`:

```tsx
import Link from "next/link";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/cases", label: "Cases" },
  { href: "/settings", label: "Settings" },
];

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-hairline">
        <div className="flex items-center px-5 py-3">
          <span className="font-display text-sm font-semibold tracking-tight">Nomos — Case Clearing</span>
        </div>
      </header>
      <div className="flex">
        <nav className="w-48 shrink-0 border-r border-hairline p-4">
          <ul className="space-y-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block rounded-control border border-transparent px-3 py-1.5 text-sm hover:border-hairline">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
```

Note: active-state highlight (voltage left-border on current route) can use `usePathname` in a small client `NavLink`; optional polish — base nav above is sufficient for the build.

- [ ] **Step 2: Build verify**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add app/(app)/layout.tsx
git commit -m "feat(ui): nav — Dashboard · Cases · Settings"
```

---

### Task F2: Redirects (/cases→ stays, /admin→/settings, root)

**Files:**
- Modify: `app/page.tsx`
- Replace: `app/(app)/admin/page.tsx`

- [ ] **Step 1: Root redirect now points to dashboard group**

`app/page.tsx` — the dashboard lives in the `(app)` group at `/`, so the existing top-level `app/page.tsx` (which redirects to `/cases`) conflicts with `app/(app)/page.tsx`. Delete `app/page.tsx` (the `(app)/page.tsx` now owns `/`).

Run: `git rm app/page.tsx`

- [ ] **Step 2: /admin → /settings redirect**

Replace `app/(app)/admin/page.tsx` with:

```tsx
import { redirect } from "next/navigation";
export default function AdminRedirect() {
  redirect("/settings");
}
```

- [ ] **Step 3: Build verify**

Run: `npm run build`
Expected: PASS; `/` = dashboard, `/admin` redirects to `/settings`. Confirm no route collision error for `/`.

- [ ] **Step 4: Commit**

```bash
git add app/page.tsx app/(app)/admin/page.tsx
git commit -m "feat(ui): root = dashboard, /admin redirects to /settings"
```

---

### Task F3: Re-skin Cases board + cards

**Files:**
- Modify: `components/case/StatusBadge.tsx`, `components/case/CaseCard.tsx`, `app/(app)/cases/page.tsx`

- [ ] **Step 1: StatusBadge delegates to StatusPill**

Replace `components/case/StatusBadge.tsx` body so it renders the shared pill:

```tsx
import { StatusPill } from "@/components/ui/StatusPill";
export function StatusBadge({ status }: { status: string }) {
  return <StatusPill status={status} />;
}
```

- [ ] **Step 2: CaseCard hairline + mono IDs**

In `components/case/CaseCard.tsx`, swap hard borders for `border-hairline rounded-card bg-white`, render the case id and MaLo in `font-mono text-xs`, and keep the existing data. (Visual-only; preserve props/types.)

- [ ] **Step 3: Cases board heading uses display font**

In `app/(app)/cases/page.tsx`, change the `h1` to `className="font-display text-2xl font-semibold tracking-tight"` and the count subtitle to `text-ink/50`.

- [ ] **Step 4: Build verify**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/case/StatusBadge.tsx components/case/CaseCard.tsx app/(app)/cases/page.tsx
git commit -m "feat(ui): re-skin cases board to new design language"
```

---

### Task F4: Full verification + DB push

**Files:** none (verification only)

- [ ] **Step 1: Typecheck + tests + build**

Run: `npm run typecheck && npm test && npm run build`
Expected: typecheck clean; all tests pass (existing 57 + new guards + kpis); build compiles all routes.

- [ ] **Step 2: Push schema + reseed (requires DATABASE_URL)**

Run: `npm run db:push && npm run seed`
Expected: `users`, `supplier_dsos` tables created/updated; seed inserts users with status + supplier_dsos links. (If `customers` table lingers in the DB from a prior push, drop it manually or accept the rename via Drizzle's prompt.)

- [ ] **Step 3: Manual smoke (dev)**

Run: `npm run dev`, then visit `/` (dashboard renders, KPIs populate), `/settings` (create a DSO, create a supplier linking that DSO, create a user constrained to that DSO, edit it to `needs_info` and click "Create case from missing info", verify it appears on `/cases`), and confirm delete-blocking shows a friendly message when deleting a supplier that has users.

- [ ] **Step 4: Commit any fixups**

```bash
git add -A
git commit -m "chore: verification fixups for settings + dashboard"
```

---

## Self-Review Notes

- **Spec coverage:** design tokens/fonts/primitives (A) ✓; users rename + status + supplier_dsos + inheritance + nested grid + status→case + block-on-delete (B–D) ✓; CRUD API (C) ✓; dashboard three bands + `/api/dashboard` + KPIs + polling (E) ✓; nav + redirect + cases re-skin (F) ✓.
- **Deferred spec open-items** intentionally simplified for the hackathon: live transcript ticker is represented by the live-now card (case + counterparty + timer-ready) without mid-call partials; KPI window is "all-time + calls-today" per the TDD'd formulas; multi-select is the in-house chip component (D3).
- **Type consistency:** repository fn names (`createSupplier`/`updateSupplier`/`deleteSupplier`, etc.) match the route imports; `computeKpis` signature matches its test and the `/api/dashboard` caller; `allowedDsoIds`/`dependencyBlock` match across guard tests, repository, and UserForm.
