import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { cases, calls, reminders } from "@/lib/db/schema";
import { computeKpis } from "@/lib/dashboard/kpis";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const allCases = await db.select().from(cases);
    // All calls feed the KPIs; recentCalls is only the UI list (limit 8).
    const allCalls = await db.select().from(calls).orderBy(desc(calls.createdAt));
    const recentCalls = allCalls.slice(0, 8);
    const needsHuman = allCases.filter((c) => c.status === "needs_human");
    const live = allCases.filter((c) => c.status === "calling");
    const pendingReminders = await db.select().from(reminders).where(eq(reminders.status, "pending"));
    const today = new Date().toISOString().slice(0, 10);
    const kpis = computeKpis(
      allCases.map((c) => ({ status: c.status })),
      allCalls.map((c) => ({ createdAt: c.createdAt, scorecard: c.scorecard as any })),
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
