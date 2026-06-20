import { NextResponse } from "next/server";
import { MeterOperatorInput } from "@/lib/validation/entities";
import { createMeterOperator } from "@/lib/db/entities";

export async function POST(req: Request) {
  const parsed = MeterOperatorInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await createMeterOperator(parsed.data));
}
