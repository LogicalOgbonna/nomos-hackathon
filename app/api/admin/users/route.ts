import { NextResponse } from "next/server";
import { UserInput } from "@/lib/validation/entities";
import { createUser } from "@/lib/db/entities";

export async function POST(req: Request) {
  const parsed = UserInput.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  return NextResponse.json(await createUser(parsed.data));
}
