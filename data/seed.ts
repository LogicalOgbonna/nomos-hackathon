// ---------------------------------------------------------------------------
// U1 — Seed script.
//
// Upserts all fixture rows (entities + cases) into Postgres via the Drizzle
// client. Idempotent: every insert uses onConflictDoNothing keyed on the
// primary key, so re-running is safe.
//
// Run:  npx tsx data/seed.ts
//
// Requires DATABASE_URL. If it is unset the script prints a clear message and
// exits 0 (rather than crashing) so it is safe to invoke in any environment.
// ---------------------------------------------------------------------------

import { CASE_BUNDLES, supplierDsoLinks } from "./fixtures";

// De-duplicate fixture rows by their primary key (Nomos supplier is shared
// across every bundle; DSOs/MaLos/etc. are unique per case but we dedupe
// defensively in case fixtures ever overlap).
function uniqueBy<T>(rows: T[], key: (row: T) => string): T[] {
  const seen = new Map<string, T>();
  for (const row of rows) {
    const k = key(row);
    if (!seen.has(k)) seen.set(k, row);
  }
  return [...seen.values()];
}

async function seed(): Promise<void> {
  // Deferred imports: `@/lib/db/client` instantiates the Neon client at module
  // load, which throws when DATABASE_URL is unset. We only reach here once it
  // is set, so importing lazily keeps the unset path crash-free.
  const { db } = await import("@/lib/db/client");
  const {
    suppliers,
    dsos,
    meterOperators,
    marketLocations,
    meters,
    users,
    supplierDsos,
    cases,
    calls,
    reminders,
    actions,
  } = await import("@/lib/db/schema");

  // --reset / SEED_RESET=1 wipes the world + work tables before seeding so the
  // DB exactly reflects the fixtures (plain inserts use onConflictDoNothing and
  // never delete stale rows or apply edits to existing ones). Destructive:
  // removes all cases, calls, reminders, and actions (demo history).
  const reset = process.argv.includes("--reset") || process.env.SEED_RESET === "1";
  if (reset) {
    // Delete children before parents to satisfy FK constraints.
    await db.delete(actions);
    await db.delete(reminders);
    await db.delete(calls);
    await db.delete(cases);
    await db.delete(users);
    await db.delete(meters);
    await db.delete(supplierDsos);
    await db.delete(marketLocations);
    await db.delete(meterOperators);
    await db.delete(dsos);
    await db.delete(suppliers);
    console.log("Reset: wiped all world + work tables.");
  }

  const supplierRows = uniqueBy(
    CASE_BUNDLES.map((b) => b.supplier),
    (r) => r.id,
  );
  const dsoRows = uniqueBy(
    CASE_BUNDLES.map((b) => b.dso),
    (r) => r.id,
  );
  const meterOperatorRows = uniqueBy(
    CASE_BUNDLES.map((b) => b.meterOperator),
    (r) => r.id,
  );
  const marketLocationRows = uniqueBy(
    CASE_BUNDLES.map((b) => b.marketLocation),
    (r) => r.id,
  );
  const meterRows = uniqueBy(
    CASE_BUNDLES.map((b) => b.meter),
    (r) => r.meterNumber,
  );
  const userRows = uniqueBy(
    CASE_BUNDLES.map((b) => b.customer),
    (r) => r.id,
  );
  const caseRows = uniqueBy(
    CASE_BUNDLES.map((b) => b.case),
    (r) => r.id,
  );

  // Order matters: FK parents before children.
  await db
    .insert(suppliers)
    .values(
      supplierRows.map((s) => ({
        id: s.id,
        name: s.name,
        phone: s.phone,
        isSelf: s.isSelf,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(dsos)
    .values(
      dsoRows.map((d) => ({
        id: d.id,
        name: d.name,
        phone: d.phone,
        ivrMenu: d.ivrMenu ?? null,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(supplierDsos)
    .values(supplierDsoLinks)
    .onConflictDoNothing();

  await db
    .insert(meterOperators)
    .values(
      meterOperatorRows.map((m) => ({
        id: m.id,
        name: m.name,
        phone: m.phone,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(marketLocations)
    .values(
      marketLocationRows.map((m) => ({
        id: m.id,
        address: m.address,
        dsoId: m.dsoId,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(meters)
    .values(
      meterRows.map((m) => ({
        meterNumber: m.meterNumber,
        maloId: m.maloId,
        meterOperatorId: m.meterOperatorId,
        status: m.status,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(users)
    .values(
      userRows.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        address: c.address,
        billingAddress: c.billingAddress,
        status: "active" as const,
        supplierId: c.supplierId,
        maloId: c.maloId,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(cases)
    .values(
      caseRows.map((c) => ({
        id: c.id,
        customerId: c.customerId,
        intent: c.intent,
        source: c.source,
        title: c.title,
        description: c.description,
        priority: c.priority,
        currentCounterpartyType: c.currentCounterpartyType,
        currentCounterpartyId: c.currentCounterpartyId,
        groundTruth: c.groundTruth,
        registrationStatus: c.registrationStatus ?? null,
        missingFields: c.missingFields ?? null,
      })),
    )
    .onConflictDoNothing();

  console.log(
    `Seeded: ${supplierRows.length} supplier(s), ${dsoRows.length} DSO(s), ` +
      `${supplierDsoLinks.length} supplier-DSO link(s), ` +
      `${meterOperatorRows.length} meter operator(s), ${marketLocationRows.length} MaLo(s), ` +
      `${meterRows.length} meter(s), ${userRows.length} user(s), ` +
      `${caseRows.length} case(s).`,
  );
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.log(
      "DATABASE_URL is not set — skipping seed. " +
        "Set DATABASE_URL and re-run `npx tsx data/seed.ts` to populate the database.",
    );
    return;
  }

  try {
    await seed();
    console.log("Seed complete.");
  } catch (err) {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  // Last-resort guard so the process never crashes unhandled.
  console.error("Unexpected error during seed:", err);
  process.exitCode = 1;
});
