import type { CaseSummary, Counterparty, Extraction } from "@/lib/types";

// ---------------------------------------------------------------------------
// Running case summary (the "summary layer"). Re-derived from raw history —
// the append-only action log + each call's extraction already hold everything
// learned so far, so this is a pure RENDER of durable state, never a lossy fold
// of its own previous output. Same family as report.ts / brain.ts: no DB, no
// network, no LLM. See docs/superpowers/specs/2026-06-21-case-summary-layer.
// ---------------------------------------------------------------------------

export interface SummaryCall {
  counterpartyType: string;
  extraction: Extraction | null;
}

export interface SummaryAction {
  type: string;
  description: string;
}

export interface DeriveSummaryInput {
  status: string;
  intent: string;
  currentCounterparty: { type: Counterparty; name: string } | null;
  registrationStatus: string | null;
  missingFields: string[];
  calls: SummaryCall[]; // chronological order (oldest first)
  actions: SummaryAction[];
}

/** Push `value` onto `list` only if it is not already present (order-stable dedup). */
function pushUnique(list: string[], value: string): void {
  if (!list.includes(value)) list.push(value);
}

/** Latest call that actually produced an extraction (the freshest outcome). */
function lastExtraction(calls: SummaryCall[]): Extraction | null {
  for (let i = calls.length - 1; i >= 0; i--) {
    if (calls[i].extraction) return calls[i].extraction;
  }
  return null;
}

/** The concrete next move, derived from the case's current state. */
function deriveNextAction(
  status: string,
  currentCounterparty: { name: string } | null,
): string | null {
  switch (status) {
    case "calling":
      return currentCounterparty
        ? `Calling ${currentCounterparty.name}`
        : "Placing the next call";
    case "waiting":
      return "Waiting for a callback / reminder";
    case "needs_human":
      return "Escalated — needs a human operator";
    case "closed":
      return null;
    default:
      return null;
  }
}

/**
 * Build the structured running summary for a case (layer 1). Pure: same inputs
 * always yield the same output.
 */
export function deriveSummary(input: DeriveSummaryInput): CaseSummary {
  const { calls, missingFields } = input;

  // Facts learned — confirmed identifiers and revealed values, in call order.
  const factsLearned: string[] = [];
  for (const c of calls) {
    const e = c.extraction;
    if (!e) continue;
    if (e.maloConfirmed) pushUnique(factsLearned, `MaLo confirmed: ${e.maloConfirmed}`);
    if (e.referenceNumber) pushUnique(factsLearned, `Reference number: ${e.referenceNumber}`);
    if (e.revealedValue) pushUnique(factsLearned, `Revealed: ${e.revealedValue}`);
  }

  // Open questions — missing fields + handoffs no later call has chased down.
  const openQuestions: string[] = [];
  for (const field of missingFields) {
    pushUnique(openQuestions, `Missing: ${field}`);
  }
  calls.forEach((c, i) => {
    const target = c.extraction?.handsOffTo;
    if (!target) return;
    const followed = calls.slice(i + 1).some((later) => later.counterpartyType === target);
    if (!followed) {
      pushUnique(openQuestions, `Awaiting clarification from ${target}`);
    }
  });

  // Last outcome — freshest diagnosis / next step.
  const latest = lastExtraction(calls);
  let lastOutcome: string | null = null;
  if (latest) {
    if (latest.diagnosis && latest.nextStep) {
      lastOutcome = `${latest.diagnosis} → ${latest.nextStep}`;
    } else {
      lastOutcome = latest.diagnosis ?? latest.nextStep ?? null;
    }
  }

  return {
    status: input.status,
    intent: input.intent,
    currentCounterparty: input.currentCounterparty,
    registrationStatus: input.registrationStatus,
    factsLearned,
    openQuestions,
    callsPlaced: calls.length,
    lastOutcome,
    nextAction: deriveNextAction(input.status, input.currentCounterparty),
  };
}

/**
 * Deterministic prose rendering of a CaseSummary (layer 2 fallback). Used when
 * the LLM narrative is unavailable so the case flow never blocks on a network
 * call. English, a few sentences, safe for both the operator and the prompt.
 */
export function templateNarrative(s: CaseSummary): string {
  const parts: string[] = [];

  const intent = s.intent.replace(/_/g, " ");
  parts.push(
    s.callsPlaced === 0
      ? `No calls placed yet on this ${intent} case.`
      : `${s.callsPlaced} call${s.callsPlaced === 1 ? "" : "s"} placed on this ${intent} case.`,
  );

  if (s.currentCounterparty) {
    parts.push(`Currently with ${s.currentCounterparty.name} (${s.currentCounterparty.type}).`);
  }
  if (s.lastOutcome) {
    parts.push(`Latest: ${s.lastOutcome}.`);
  }
  if (s.factsLearned.length > 0) {
    parts.push(`Learned: ${s.factsLearned.join("; ")}.`);
  }
  if (s.registrationStatus) {
    parts.push(`Registration: ${s.registrationStatus}.`);
  }
  if (s.openQuestions.length > 0) {
    parts.push(`Open: ${s.openQuestions.join("; ")}.`);
  }
  if (s.nextAction) {
    parts.push(`Next: ${s.nextAction}.`);
  }

  return parts.join(" ");
}
