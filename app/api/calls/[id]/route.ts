import { NextResponse } from "next/server";

import { getCall } from "@/lib/db/cases";

// ---------------------------------------------------------------------------
// U6 — GET a single call (powers the Call Review screen, spec §9).
// Returns the full call row plus joined context (case, customer, counterparty)
// via getCall(): transcriptDe, transcriptEn, extraction, scorecard,
// recordingUrl, note, status, and the cross-links. 404 if missing.
// ---------------------------------------------------------------------------

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const result = await getCall(id);
    if (!result) {
      return NextResponse.json({ error: "Call not found" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load call" },
      { status: 500 },
    );
  }
}
