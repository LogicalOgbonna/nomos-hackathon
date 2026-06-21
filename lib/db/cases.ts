import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  actions,
  calls,
  cases,
  users,
  dsos,
  marketLocations,
  meterOperators,
  meters,
  reminders,
  suppliers,
  supplierDsos,
} from "@/lib/db/schema";
import {
  DECISION_TO_ACTION_LOG,
  type CaseState,
  type Counterparty,
  type Decision,
} from "@/lib/types";
import { transition } from "@/lib/core/stateMachine";
import { buildReport } from "@/lib/core/report";
import { deriveSummary, type SummaryCall } from "@/lib/core/summary";
import { writeSummaryNarrative } from "@/lib/core/summary-narrative";
import { startOutboundCall } from "@/lib/voice/elevenlabs";
import { nomosFirstMessage, nomosSystemPrompt, type NomosCase } from "@/lib/voice/prompts";

// ---------------------------------------------------------------------------
// Row types — camelCase mirrors of each table (the cross-unit contract). U6/U7
// import these, so they are explicit rather than `typeof table.$inferSelect`.
// ---------------------------------------------------------------------------

export type CaseRow = {
  id: string;
  customerId: string;
  intent: string;
  source: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  currentCounterpartyType: string | null;
  currentCounterpartyId: string | null;
  groundTruth: unknown;
  registrationStatus: string | null;
  missingFields: unknown;
  finalReport: string | null;
  nextAction: unknown;
  summary: unknown;
  summaryNarrative: string | null;
  summaryUpdatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
};

export type CallRow = {
  id: string;
  caseId: string;
  counterpartyType: string;
  counterpartyId: string | null;
  toNumber: string | null;
  fromNumber: string | null;
  elevenlabsConversationId: string | null;
  twilioCallSid: string | null;
  status: string;
  transcriptDe: unknown;
  transcriptEn: unknown;
  extraction: unknown;
  scorecard: unknown;
  note: string | null;
  recordingUrl: string | null;
  createdAt: Date;
  endedAt: Date | null;
};

export type ActionRow = {
  id: string;
  caseId: string;
  seq: number;
  type: string;
  description: string;
  fromCallId: string | null;
  result: string;
  actor: string;
  createdAt: Date;
};

export type ReminderRow = {
  id: string;
  caseId: string;
  dueAt: Date;
  reason: string;
  context: string | null;
  status: string;
  fromCallId: string | null;
};

export type FullCase = CaseRow & {
  customer: { id: string; name: string } | null;
  calls: CallRow[];
  actions: ActionRow[];
  reminders: ReminderRow[];
};

export type FullCall = CallRow & {
  case: { id: string; title: string; status: string } | null;
  customer: { id: string; name: string } | null;
  counterparty: { type: string; name: string; phone: string } | null;
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listCases(): Promise<
  (CaseRow & { calls: Pick<CallRow, "id" | "status" | "scorecard">[] })[]
> {
  const caseRows = (await db
    .select()
    .from(cases)
    .orderBy(desc(cases.createdAt))) as CaseRow[];

  if (caseRows.length === 0) return [];

  const caseIds = caseRows.map((c) => c.id);
  const callRows = (await db
    .select({
      id: calls.id,
      caseId: calls.caseId,
      status: calls.status,
      scorecard: calls.scorecard,
    })
    .from(calls)
    .where(inArray(calls.caseId, caseIds))
    .orderBy(calls.createdAt)) as Array<{
    id: string;
    caseId: string;
    status: string;
    scorecard: unknown;
  }>;

  const byCase = new Map<string, Pick<CallRow, "id" | "status" | "scorecard">[]>();
  for (const c of callRows) {
    const list = byCase.get(c.caseId) ?? [];
    list.push({ id: c.id, status: c.status, scorecard: c.scorecard });
    byCase.set(c.caseId, list);
  }

  return caseRows.map((c) => ({ ...c, calls: byCase.get(c.id) ?? [] }));
}

export async function getCase(id: string): Promise<FullCase | null> {
  const caseRows = (await db
    .select()
    .from(cases)
    .where(eq(cases.id, id))
    .limit(1)) as CaseRow[];

  const caseRow = caseRows[0];
  if (!caseRow) return null;

  const [callRows, actionRows, reminderRows, userRows] = await Promise.all([
    db.select().from(calls).where(eq(calls.caseId, id)).orderBy(calls.createdAt) as Promise<
      CallRow[]
    >,
    db.select().from(actions).where(eq(actions.caseId, id)).orderBy(actions.seq) as Promise<
      ActionRow[]
    >,
    db
      .select()
      .from(reminders)
      .where(eq(reminders.caseId, id))
      .orderBy(reminders.dueAt) as Promise<ReminderRow[]>,
    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.id, caseRow.customerId))
      .limit(1),
  ]);

  return {
    ...caseRow,
    customer: userRows[0] ?? null,
    calls: callRows,
    actions: actionRows,
    reminders: reminderRows,
  };
}

export async function getCall(id: string): Promise<FullCall | null> {
  const callRows = (await db
    .select()
    .from(calls)
    .where(eq(calls.id, id))
    .limit(1)) as CallRow[];

  const callRow = callRows[0];
  if (!callRow) return null;

  // Case context (via calls.caseId) — and the case's customer (case → users).
  const caseRows = (await db
    .select({
      id: cases.id,
      title: cases.title,
      status: cases.status,
      customerId: cases.customerId,
    })
    .from(cases)
    .where(eq(cases.id, callRow.caseId))
    .limit(1)) as Array<{
    id: string;
    title: string;
    status: string;
    customerId: string;
  }>;
  const caseRow = caseRows[0];

  const [customer, counterparty] = await Promise.all([
    caseRow
      ? db
          .select({ id: users.id, name: users.name })
          .from(users)
          .where(eq(users.id, caseRow.customerId))
          .limit(1)
          .then((rows) => rows[0] ?? null)
      : Promise.resolve(null),
    // Resolve the dialed counterparty (dso / supplier / meter_operator).
    resolveCounterparty(
      callRow.counterpartyType as Counterparty,
      callRow.counterpartyId,
    ).then((c) =>
      c ? { type: callRow.counterpartyType, name: c.name, phone: c.phone } : null,
    ),
  ]);

  return {
    ...callRow,
    case: caseRow
      ? { id: caseRow.id, title: caseRow.title, status: caseRow.status }
      : null,
    customer,
    counterparty,
  };
}

export type CustomerDetail = {
  id: string;
  name: string;
  email: string;
  address: string;
  billingAddress: string | null;
  status: string;
  supplierId: string;
  maloId: string;
  cases: { id: string; title: string; intent: string; status: string }[];
};

export async function getCustomer(id: string): Promise<CustomerDetail | null> {
  const userRows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  const u = userRows[0];
  if (!u) return null;

  const caseRows = await db
    .select({
      id: cases.id,
      title: cases.title,
      intent: cases.intent,
      status: cases.status,
    })
    .from(cases)
    .where(eq(cases.customerId, id))
    .orderBy(desc(cases.createdAt));

  return { ...u, cases: caseRows };
}

export async function listEntities(): Promise<{
  suppliers: any[];
  dsos: any[];
  meterOperators: any[];
  users: any[];
  marketLocations: any[];
  meters: any[];
  supplierDsos: any[];
}> {
  const [
    supplierRows,
    dsoRows,
    meterOperatorRows,
    userRows,
    marketLocationRows,
    meterRows,
    supplierDsoRows,
  ] = await Promise.all([
    db.select().from(suppliers),
    db.select().from(dsos),
    db.select().from(meterOperators),
    db.select().from(users),
    db.select().from(marketLocations),
    db.select().from(meters),
    db.select().from(supplierDsos),
  ]);

  return {
    suppliers: supplierRows,
    dsos: dsoRows,
    meterOperators: meterOperatorRows,
    users: userRows,
    marketLocations: marketLocationRows,
    meters: meterRows,
    supplierDsos: supplierDsoRows,
  };
}

// ---------------------------------------------------------------------------
// Action log
// ---------------------------------------------------------------------------

export async function appendAction(
  caseId: string,
  a: { type: string; description: string; fromCallId?: string | null; result?: string },
): Promise<void> {
  const existing = (await db
    .select({ seq: actions.seq })
    .from(actions)
    .where(eq(actions.caseId, caseId))) as Array<{ seq: number }>;

  const nextSeq =
    existing.reduce((max, r) => (r.seq > max ? r.seq : max), 0) + 1;

  await db.insert(actions).values({
    id: newId("act"),
    caseId,
    seq: nextSeq,
    type: a.type,
    description: a.description,
    fromCallId: a.fromCallId ?? null,
    result: a.result ?? "success",
  });

  // Layer-1 summary is free to recompute — keep it current after every action.
  // Outcome may still be unknown here (e.g. placed_call), so skip the narrative.
  await refreshSummary(caseId, { narrative: false });
}

// ---------------------------------------------------------------------------
// Running summary (the "summary layer")
// ---------------------------------------------------------------------------

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/**
 * Recompute the case summary from its durable history (action log + per-call
 * extractions) and persist it. Layer 1 (structured `summary`) is always
 * refreshed; layer 2 (LLM `summaryNarrative`) only when `narrative` is true —
 * i.e. on meaningful outcome events, not on bare "placed call". Never throws:
 * the summary is a derived view, so a failure here must not break case flow.
 */
export async function refreshSummary(
  caseId: string,
  opts: { narrative: boolean },
): Promise<void> {
  try {
    const full = await getCase(caseId);
    if (!full) return;

    const counterpartyName =
      full.currentCounterpartyType && full.currentCounterpartyId
        ? (
            await resolveCounterparty(
              full.currentCounterpartyType as Counterparty,
              full.currentCounterpartyId,
            )
          )?.name ?? null
        : null;

    const summaryCalls: SummaryCall[] = full.calls.map((c) => ({
      counterpartyType: c.counterpartyType,
      extraction: (c.extraction as SummaryCall["extraction"]) ?? null,
    }));

    const summary = deriveSummary({
      status: full.status,
      intent: full.intent,
      currentCounterparty:
        full.currentCounterpartyType && counterpartyName
          ? { type: full.currentCounterpartyType as Counterparty, name: counterpartyName }
          : null,
      registrationStatus: full.registrationStatus,
      missingFields: asStringArray(full.missingFields),
      calls: summaryCalls,
      actions: full.actions.map((a) => ({ type: a.type, description: a.description })),
    });

    const narrative = opts.narrative
      ? await writeSummaryNarrative(summary)
      : undefined;

    await db
      .update(cases)
      .set({
        summary,
        summaryUpdatedAt: new Date(),
        ...(narrative !== undefined ? { summaryNarrative: narrative } : {}),
      })
      .where(eq(cases.id, caseId));
  } catch (err) {
    console.warn(
      `[refreshSummary] failed for ${caseId}: ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }
}

// ---------------------------------------------------------------------------
// State machine
// ---------------------------------------------------------------------------

export async function setState(caseId: string, to: CaseState): Promise<void> {
  const rows = (await db
    .select({ status: cases.status })
    .from(cases)
    .where(eq(cases.id, caseId))
    .limit(1)) as Array<{ status: string }>;

  const current = rows[0];
  if (!current) throw new Error(`Case not found: ${caseId}`);

  // Validates the move (throws on illegal transition).
  const next = transition(current.status as CaseState, to);

  await db
    .update(cases)
    .set({ status: next, updatedAt: new Date() })
    .where(eq(cases.id, caseId));
}

/**
 * Human override: close a case from any state. The autonomous state machine
 * treats `needs_human`/`closed` as terminal, but an operator who has taken
 * over a case can resolve it manually, so this bypasses `transition()`.
 */
export async function resolveCase(caseId: string, report?: string): Promise<CaseRow> {
  const rows = (await db
    .select({ status: cases.status })
    .from(cases)
    .where(eq(cases.id, caseId))
    .limit(1)) as Array<{ status: string }>;
  if (!rows[0]) throw new Error(`Case not found: ${caseId}`);

  const updated = (await db
    .update(cases)
    .set({
      status: "closed",
      finalReport: report ?? "Resolved manually by operator.",
      closedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(cases.id, caseId))
    .returning()) as CaseRow[];

  // Manual close — refresh the summary so the closed state is reflected.
  await refreshSummary(caseId, { narrative: true });

  return updated[0];
}

// ---------------------------------------------------------------------------
// Placing the outbound call
// ---------------------------------------------------------------------------

const COUNTERPARTY_REASON: Record<Counterparty, string> = {
  dso: "dem Netzbetreiber",
  supplier: "dem Lieferanten",
  meter_operator: "dem Messstellenbetreiber",
};

async function resolveCounterparty(
  type: Counterparty,
  id: string | null,
): Promise<{ name: string; phone: string } | null> {
  if (!id) return null;
  if (type === "dso") {
    const r = (await db.select().from(dsos).where(eq(dsos.id, id)).limit(1)) as Array<{
      name: string;
      phone: string;
    }>;
    return r[0] ? { name: r[0].name, phone: r[0].phone } : null;
  }
  if (type === "supplier") {
    const r = (await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, id))
      .limit(1)) as Array<{ name: string; phone: string }>;
    return r[0] ? { name: r[0].name, phone: r[0].phone } : null;
  }
  const r = (await db
    .select()
    .from(meterOperators)
    .where(eq(meterOperators.id, id))
    .limit(1)) as Array<{ name: string; phone: string }>;
  return r[0] ? { name: r[0].name, phone: r[0].phone } : null;
}

// In-flight call statuses — a row sits in one of these from dial until the
// post-call webhook flips it to 'completed'. Used to count live conversations.
const ACTIVE_CALL_STATUSES = ["dialing", "queued"] as const;

// ElevenLabs caps simultaneous conversations per plan. Free tier ≈ 4. Override
// via env if you upgrade. We never let in-flight calls exceed this, so the
// (N+1)th Start is refused cleanly instead of getting a 429 mid-dial and
// stranding a case in 'calling'.
export const MAX_CONCURRENT_CALLS = Number(
  process.env.ELEVENLABS_MAX_CONCURRENT_CALLS ?? "4",
);

/** Thrown when a new call would exceed MAX_CONCURRENT_CALLS. Route maps to 429. */
export class CallConcurrencyLimitError extends Error {
  readonly active: number;
  readonly limit: number;
  constructor(active: number, limit: number) {
    super(
      `All ${limit} call lines are busy (${active} in progress). Wait for a call to finish, then try again.`,
    );
    this.name = "CallConcurrencyLimitError";
    this.active = active;
    this.limit = limit;
  }
}

/** Count calls currently in flight across all cases (status dialing|queued). */
async function countActiveCalls(excludeCaseId?: string): Promise<number> {
  const rows = (await db
    .select({ id: calls.id, caseId: calls.caseId })
    .from(calls)
    .where(inArray(calls.status, ACTIVE_CALL_STATUSES as unknown as string[]))) as Array<{
    id: string;
    caseId: string;
  }>;
  return excludeCaseId
    ? rows.filter((r) => r.caseId !== excludeCaseId).length
    : rows.length;
}

export async function startCaseCall(caseId: string): Promise<CallRow> {
  const full = await getCase(caseId);
  if (!full) throw new Error(`Case not found: ${caseId}`);

  // Concurrency guard — only meaningful when we actually place calls. In dry-run
  // mode rows never reach 'completed' (no webhook), so enforcing here would jam
  // local testing after a few clicks. Count active calls for OTHER cases so
  // re-clicking Start on this case isn't blocked by its own in-flight row.
  if (process.env.ELEVENLABS_CALLS_ENABLED === "true") {
    const active = await countActiveCalls(caseId);
    if (active >= MAX_CONCURRENT_CALLS) {
      throw new CallConcurrencyLimitError(active, MAX_CONCURRENT_CALLS);
    }
  }

  // open|waiting -> calling. Idempotent enough for the demo: only transition if
  // we are not already in 'calling' (re-clicking Start must not throw).
  if (full.status === "needs_human") {
    // Human override: `needs_human` is terminal for the autonomous loop, but an
    // operator who took over the case can place a call manually. Bypass the
    // state machine (which has no legal needs_human -> calling edge), same as
    // resolveCase bypasses it for a manual close.
    await db
      .update(cases)
      .set({ status: "calling", updatedAt: new Date() })
      .where(eq(cases.id, caseId));
  } else if (full.status !== "calling") {
    await setState(caseId, "calling");
  }

  const counterpartyType = (full.currentCounterpartyType ?? "dso") as Counterparty;

  // Customer + MarketLocation give us the four facts.
  const customerRows = (await db
    .select()
    .from(users)
    .where(eq(users.id, full.customerId))
    .limit(1)) as Array<{ name: string; address: string; maloId: string }>;
  const customer = customerRows[0];

  let maloId = customer?.maloId ?? "";
  let address = customer?.address ?? "";
  if (maloId) {
    const maloRows = (await db
      .select()
      .from(marketLocations)
      .where(eq(marketLocations.id, maloId))
      .limit(1)) as Array<{ id: string; address: string }>;
    if (maloRows[0]) {
      maloId = maloRows[0].id;
      address = maloRows[0].address || address;
    }
  }

  const target = await resolveCounterparty(
    counterpartyType,
    full.currentCounterpartyId,
  );
  // Prefer the entity's own phone (editable live in the DB — no app restart to
  // switch numbers during a demo); fall back to ELEVENLABS_COUNTERPARTY_NUMBER
  // only when the entity has no number set.
  const toNumber = target?.phone || process.env.ELEVENLABS_COUNTERPARTY_NUMBER || "";

  const nomosCase: NomosCase = {
    address,
    malo: maloId,
    counterparty: counterpartyType,
    reason: `Ein festhängender Vorgang (${full.intent}) bei ${COUNTERPARTY_REASON[counterpartyType]} soll geklärt werden: ${full.title}.`,
    // Prime the follow-up call with what prior calls/actions learned.
    priorContext: full.summaryNarrative ?? undefined,
  };

  const promptOverride = nomosSystemPrompt(nomosCase);
  const firstMessage = nomosFirstMessage(nomosCase);

  // Create the call row (status 'dialing') BEFORE dialing, so the
  // personalization webhook can correlate to the active pending call.
  const callId = newId("call");
  await db.insert(calls).values({
    id: callId,
    caseId,
    counterpartyType,
    counterpartyId: full.currentCounterpartyId ?? null,
    toNumber: toNumber || null,
    status: "dialing",
  });

  const dynamicVariables: Record<string, string> = {
    case_id: caseId,
    malo: maloId,
    address,
    customer_name: customer?.name ?? "",
  };

  const result = await startOutboundCall({
    toNumber,
    dynamicVariables,
    promptOverride,
    firstMessage,
  });

  await db
    .update(calls)
    .set({
      elevenlabsConversationId: result.conversationId,
      twilioCallSid: result.callSid,
    })
    .where(eq(calls.id, callId));

  await appendAction(caseId, {
    type: "placed_call",
    description: `Called ${target?.name ?? counterpartyType} re: ${full.title}`,
    fromCallId: callId,
  });

  const rows = (await db
    .select()
    .from(calls)
    .where(eq(calls.id, callId))
    .limit(1)) as CallRow[];
  return rows[0];
}

// ---------------------------------------------------------------------------
// Applying a brain decision
// ---------------------------------------------------------------------------

function decisionDescription(decision: Decision): string {
  const p = decision.params ?? {};
  switch (decision.actionType) {
    case "update_record": {
      const val =
        asString(p.billingAddress) ??
        asString(p.maloId) ??
        asString(p.missingField) ??
        asString(p.revealedValue) ??
        asString(p.value);
      return val ? `Updated record: ${val}` : "Updated record";
    }
    case "retrigger_registration":
      return "Re-queued Netzanmeldung; status -> resubmitted";
    case "create_reminder": {
      const days = typeof p.days === "number" ? p.days : undefined;
      return days != null
        ? `Set ${days}-day reminder`
        : "Set reminder";
    }
    case "place_followup_call":
      return `Placing follow-up call to ${asString(p.counterparty) ?? "counterparty"}`;
    case "handoff_email":
      return "Flagged: routed to email agent";
    case "escalate_human":
      return `Escalated to human${asString(p.reason) ? ` (${asString(p.reason)})` : ""}`;
    case "close":
      return "Closed case";
    default:
      return decision.rationale;
  }
}

export async function applyDecision(
  caseId: string,
  decision: Decision,
  fromCallId?: string | null,
): Promise<void> {
  const params = decision.params ?? {};

  // 1. ONE action row, typed via the decision -> action-log map.
  await appendAction(caseId, {
    type: DECISION_TO_ACTION_LOG[decision.actionType],
    description: decisionDescription(decision),
    fromCallId: fromCallId ?? null,
  });

  // 2. Mutate the DB per the action type.
  switch (decision.actionType) {
    case "update_record": {
      const billingAddress = asString(params.billingAddress);
      const maloId = asString(params.maloId);
      const missingField = asString(params.missingField);

      if (billingAddress) {
        const caseRows = (await db
          .select({ customerId: cases.customerId })
          .from(cases)
          .where(eq(cases.id, caseId))
          .limit(1)) as Array<{ customerId: string }>;
        const customerId = caseRows[0]?.customerId;
        if (customerId) {
          await db
            .update(users)
            .set({ billingAddress })
            .where(eq(users.id, customerId));
        }
      }

      if (maloId) {
        const caseRows = (await db
          .select({ customerId: cases.customerId })
          .from(cases)
          .where(eq(cases.id, caseId))
          .limit(1)) as Array<{ customerId: string }>;
        const customerId = caseRows[0]?.customerId;
        if (customerId) {
          await db
            .update(users)
            .set({ maloId })
            .where(eq(users.id, customerId));
        }
      }

      if (missingField) {
        // Record the resolved field on the case (clears the missing entry).
        await db
          .update(cases)
          .set({ missingFields: [], updatedAt: new Date() })
          .where(eq(cases.id, caseId));
      }
      break;
    }

    case "retrigger_registration":
      await db
        .update(cases)
        .set({ registrationStatus: "resubmitted", updatedAt: new Date() })
        .where(eq(cases.id, caseId));
      break;

    case "create_reminder": {
      const days = typeof params.days === "number" ? params.days : 7;
      const dueAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      await db.insert(reminders).values({
        id: newId("rem"),
        caseId,
        dueAt,
        reason: asString(params.reason) ?? `Callback in ${days} day(s)`,
        context: asString(params.context) ?? null,
        fromCallId: fromCallId ?? null,
      });
      break;
    }

    case "place_followup_call": {
      const counterparty = asString(params.counterparty);
      if (counterparty) {
        await db
          .update(cases)
          .set({ currentCounterpartyType: counterparty, updatedAt: new Date() })
          .where(eq(cases.id, caseId));
      }
      break;
    }

    case "handoff_email":
    case "escalate_human":
    case "close":
      // No side-effect mutation beyond the action + state transition.
      break;
  }

  // 3. Transition state. The brain only ever emits a terminal-ish next state
  //    (waiting | calling | needs_human | closed) — never "processing" — but a
  //    case is still in "calling" when its call ends, and the state machine only
  //    allows calling → processing. Bridge that hop here so the decision's move
  //    (processing → nextState) is legal. Re-entrant: if a retry already moved
  //    the case past "calling", skip the bridge.
  const stateRows = (await db
    .select({ status: cases.status })
    .from(cases)
    .where(eq(cases.id, caseId))
    .limit(1)) as Array<{ status: string }>;
  if (stateRows[0]?.status === "calling") {
    await setState(caseId, "processing");
  }
  await setState(caseId, decision.nextState);

  // 4. On close, assemble the final report from the action log + stamp closedAt.
  if (decision.nextState === "closed") {
    const full = await getCase(caseId);
    if (full) {
      const report = buildReport({
        caseTitle: full.title,
        intent: full.intent,
        actions: full.actions.map((a) => ({
          seq: a.seq,
          type: a.type,
          description: a.description,
        })),
        outcome: decision.rationale,
      });
      await db
        .update(cases)
        .set({ finalReport: report, closedAt: new Date(), updatedAt: new Date() })
        .where(eq(cases.id, caseId));
    }
  }

  // Outcome is now recorded and the case has moved — refresh the full summary
  // including the LLM narrative the next call / operator reads.
  await refreshSummary(caseId, { narrative: true });
}

// ---------------------------------------------------------------------------
// Personalization-webhook correlation
// ---------------------------------------------------------------------------

export async function getPendingCallContext(): Promise<{
  caseId: string;
  counterparty: string;
  case: FullCase;
} | null> {
  // Most recent case in 'calling' state that has a 'dialing'/'queued' call.
  const callingCases = (await db
    .select()
    .from(cases)
    .where(eq(cases.status, "calling"))
    .orderBy(desc(cases.updatedAt))) as CaseRow[];

  for (const c of callingCases) {
    const pending = (await db
      .select({ id: calls.id, counterpartyType: calls.counterpartyType })
      .from(calls)
      .where(
        and(eq(calls.caseId, c.id), inArray(calls.status, ["dialing", "queued"])),
      )
      .orderBy(desc(calls.createdAt))
      .limit(1)) as Array<{ id: string; counterpartyType: string }>;

    if (pending[0]) {
      const full = await getCase(c.id);
      if (full) {
        return {
          caseId: c.id,
          counterparty: pending[0].counterpartyType,
          case: full,
        };
      }
    }
  }

  return null;
}
