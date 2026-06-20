import { NextResponse } from "next/server";

import { dueReminders, fireReminder } from "@/lib/reminders";

export const dynamic = "force-dynamic";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (secret && auth === `Bearer ${secret}`) return true;
  // Demo "fire now" path used by the admin DemoBar.
  if (req.headers.get("x-demo") === "true") return true;
  return false;
}

async function handle(req: Request): Promise<NextResponse> {
  if (!authorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const due = await dueReminders();

    for (const r of due) {
      try {
        await fireReminder(r.id);
      } catch (err) {
        // One bad reminder must not abort the sweep.
        console.error(`fireReminder failed for ${r.id}:`, err);
      }
    }

    return NextResponse.json({ fired: due.length });
  } catch (err) {
    console.error("reminders cron sweep failed:", err);
    return NextResponse.json({ error: "sweep failed" }, { status: 500 });
  }
}

export async function GET(req: Request): Promise<NextResponse> {
  return handle(req);
}

export async function POST(req: Request): Promise<NextResponse> {
  return handle(req);
}
