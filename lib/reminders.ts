import { and, asc, eq, lte } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { reminders } from "@/lib/db/schema";
import { appendAction, startCaseCall } from "@/lib/db/cases";

const DAY_MS = 24 * 60 * 60 * 1000;

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ---------------------------------------------------------------------------
// createReminder — schedule a callback N days out.
// ---------------------------------------------------------------------------

export async function createReminder(args: {
  caseId: string;
  days: number;
  reason: string;
  context?: string;
  fromCallId?: string | null;
}): Promise<string> {
  const id = newId("rem");
  const dueAt = new Date(Date.now() + args.days * DAY_MS);

  await db.insert(reminders).values({
    id,
    caseId: args.caseId,
    dueAt,
    reason: args.reason,
    context: args.context ?? null,
    status: "pending",
    fromCallId: args.fromCallId ?? null,
  });

  return id;
}

// ---------------------------------------------------------------------------
// dueReminders — pending reminders whose dueAt has passed.
// ---------------------------------------------------------------------------

export async function dueReminders(): Promise<
  { id: string; caseId: string; context: string | null }[]
> {
  const rows = (await db
    .select({
      id: reminders.id,
      caseId: reminders.caseId,
      context: reminders.context,
    })
    .from(reminders)
    .where(and(eq(reminders.status, "pending"), lte(reminders.dueAt, new Date())))
    .orderBy(asc(reminders.dueAt))) as Array<{
    id: string;
    caseId: string;
    context: string | null;
  }>;

  return rows;
}

// ---------------------------------------------------------------------------
// fireReminder — mark fired, append the saved context as a note, re-enter the
// case into a call. startCaseCall handles waiting|open -> calling.
// ---------------------------------------------------------------------------

export async function fireReminder(id: string): Promise<void> {
  // Load the reminder so we have the case + saved context.
  const rows = (await db
    .select({
      id: reminders.id,
      caseId: reminders.caseId,
      context: reminders.context,
      status: reminders.status,
    })
    .from(reminders)
    .where(eq(reminders.id, id))
    .limit(1)) as Array<{
    id: string;
    caseId: string;
    context: string | null;
    status: string;
  }>;

  const reminder = rows[0];
  if (!reminder) throw new Error(`Reminder not found: ${id}`);

  // Mark fired first so a re-entry loop can't re-fire the same reminder.
  await db
    .update(reminders)
    .set({ status: "fired" })
    .where(eq(reminders.id, id));

  // Surface the saved context on the case timeline so the next call's prompt /
  // reviewer can reference why we are calling back.
  if (reminder.context) {
    await appendAction(reminder.caseId, {
      type: "recorded_outcome",
      description: `Reminder fired — context: ${reminder.context}`,
      fromCallId: null,
    });
  }

  // Re-enter the case into a call (waiting|open -> calling).
  await startCaseCall(reminder.caseId);
}
