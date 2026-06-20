import { NextResponse } from "next/server";

import { startCaseCall } from "@/lib/db/cases";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const call = await startCaseCall(id);
    return NextResponse.json(call);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to start case call" },
      { status: 500 },
    );
  }
}
