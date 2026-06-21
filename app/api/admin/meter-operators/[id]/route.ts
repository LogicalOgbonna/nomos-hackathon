import { NextResponse } from "next/server";
import { MeterOperatorInput } from "@/lib/validation/entities";
import { updateMeterOperator, deleteMeterOperator } from "@/lib/db/entities";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = MeterOperatorInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await updateMeterOperator(id, parsed.data));
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await deleteMeterOperator(id);
  return NextResponse.json({ ok: true });
}
