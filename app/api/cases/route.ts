import { NextResponse } from "next/server";

import { listCases } from "@/lib/db/cases";

export async function GET() {
  try {
    const data = await listCases();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list cases" },
      { status: 500 },
    );
  }
}
