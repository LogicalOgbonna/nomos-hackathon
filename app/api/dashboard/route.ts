import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { cases, calls, reminders } from "@/lib/db/schema";
import { computeKpis } from "@/lib/dashboard/kpis";

export const dynamic = "force-dynamic";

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

    const toItem = (c: (typeof allCases)[number]) => ({
      id: c.id,
      title: c.title,
      intent: c.intent,
      status: c.status,
      counterparty: c.currentCounterpartyType,
      createdAt: c.createdAt,
      helga: latestScorecardByCase.get(c.id) ?? null,
      callCount: callCountByCase.get(c.id) ?? 0,
    });

    return NextResponse.json({
      // Every case, so the UI can filter by any queue client-side.
      cases: allCases.map(toItem),
      needsHuman: needsHuman.map(toItem),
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
