import { NextResponse } from "next/server";
import { SupplierInput } from "@/lib/validation/entities";
import { createSupplier } from "@/lib/db/entities";

export async function POST(req: Request) {
  const parsed = SupplierInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  try {
    return NextResponse.json(await createSupplier(parsed.data));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
