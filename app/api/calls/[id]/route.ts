import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { calls } from "@/lib/db/schema";
import type { CallRow } from "@/lib/db/cases";

// ---------------------------------------------------------------------------
// U6 — GET a single call row (powers the Call Review screen, spec §9).
// Returns transcriptDe, transcriptEn, extraction, scorecard, recordingUrl,
// note, status. 404 if missing.
// ---------------------------------------------------------------------------

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const rows = (await db
      .select()
      .from(calls)
      .where(eq(calls.id, id))
      .limit(1)) as CallRow[];

    const call = rows[0];
    if (!call) {
      return NextResponse.json({ error: "Call not found" }, { status: 404 });
    }

    return NextResponse.json(call);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load call" },
      { status: 500 },
    );
  }
}
