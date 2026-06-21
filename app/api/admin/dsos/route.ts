import { NextResponse } from "next/server";
import { DsoInput } from "@/lib/validation/entities";
import { createDso } from "@/lib/db/entities";

export async function POST(req: Request) {
  const parsed = DsoInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await createDso(parsed.data));
}
