import { NextResponse } from "next/server";

import { listEntities } from "@/lib/db/cases";

export async function GET() {
  try {
    const data = await listEntities();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list entities" },
      { status: 500 },
    );
  }
}
