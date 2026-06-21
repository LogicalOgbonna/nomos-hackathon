import { NextResponse } from "next/server";

import { CallConcurrencyLimitError, startCaseCall } from "@/lib/db/cases";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const call = await startCaseCall(id);
    return NextResponse.json(call);
  } catch (err) {
    // Concurrency cap hit → 429 with a user-facing message (not a 500).
    if (err instanceof CallConcurrencyLimitError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to start case call" },
      { status: 500 },
    );
  }
}
