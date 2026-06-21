import { NextResponse } from "next/server";

import { resolveCase } from "@/lib/db/cases";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const updated = await resolveCase(id);
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to resolve case" },
      { status: 500 },
    );
  }
}
