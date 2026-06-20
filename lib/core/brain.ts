import type { Decision, Extraction } from "@/lib/types";

export interface DecideInput {
  intent: string;
  counterparty: string;
  extraction: Extraction;
}

/** Heuristic: does this diagnosis describe a single-digit / read-back mismatch? */
function looksLikeMismatch(diagnosis: string | null): boolean {
  if (!diagnosis) return false;
  return /mismatch|does not match|doesn'?t match|abweich/i.test(diagnosis);
}

/** Heuristic: does this diagnosis describe a removed meter / new-Anlage need? */
function looksLikeMeterRemoved(diagnosis: string | null): boolean {
  if (!diagnosis) return false;
  return /meter removed|removed.*meter|ausgebaut|new anlage|neue anlage|anlage required|anlage needed/i.test(
    diagnosis,
  );
}

/**
 * Pure orchestration brain (spec §7 branch → decision table).
 *
 * Reads {intent, counterparty, extraction} and emits the next Decision.
 * No DB, no network, no LLM — a deterministic mapping the executor acts on.
 * Branches are evaluated in priority order; the first match wins.
 */
export function decide(input: DecideInput): Decision {
  const { intent, extraction } = input;

  // 1. Clerk asked us to call back in N days → schedule a reminder, wait.
  if (extraction.needsCallback != null) {
    return {
      actionType: "create_reminder",
      params: { days: extraction.needsCallback.days },
      rationale: `Clerk asked us to call back in ${extraction.needsCallback.days} day(s); scheduling a reminder and waiting.`,
      nextState: "waiting",
    };
  }

  // 2. The matter sits with another desk → switch counterparty, call again.
  if (extraction.handsOffTo != null) {
    return {
      actionType: "place_followup_call",
      params: { counterparty: extraction.handsOffTo },
      rationale: `Clerk directed us to ${extraction.handsOffTo}; placing a follow-up call to that counterparty.`,
      nextState: "calling",
    };
  }

  // 3. Read-back failed or a single-digit mismatch surfaced → human review.
  if (extraction.readbackCorrect === false || looksLikeMismatch(extraction.diagnosis)) {
    return {
      actionType: "escalate_human",
      params: {
        reason: extraction.readbackCorrect === false ? "readback_incorrect" : "diagnosis_mismatch",
        diagnosis: extraction.diagnosis,
      },
      rationale:
        extraction.readbackCorrect === false
          ? "MaLo read-back did not match; escalating to a human to avoid acting on bad data."
          : "Diagnosis flags a mismatch that the agent cannot safely resolve; escalating to a human.",
      nextState: "needs_human",
    };
  }

  // 4. Meter removed / new Anlage needed → customer must be contacted (email agent).
  if (looksLikeMeterRemoved(extraction.diagnosis)) {
    return {
      actionType: "handoff_email",
      params: { diagnosis: extraction.diagnosis },
      rationale: "Meter is removed / a new Anlage is required; the customer must be contacted, so handing off to the email agent.",
      nextState: "closed",
    };
  }

  // 5. Onboarding case with the missing piece revealed → resubmit registration, close.
  if (intent === "registration_failure" && extraction.revealedValue != null) {
    return {
      actionType: "retrigger_registration",
      params: { revealedValue: extraction.revealedValue },
      rationale: "Onboarding failure: the missing field was revealed; re-queuing the Netzanmeldung and closing.",
      nextState: "closed",
    };
  }

  // 6. Missing-info case with the value revealed → write it back, close.
  if (intent === "missing_info" && extraction.revealedValue != null) {
    return {
      actionType: "update_record",
      params: { revealedValue: extraction.revealedValue },
      rationale: "Missing information was provided by the clerk; updating the record and closing.",
      nextState: "closed",
    };
  }

  // 7. Generic resolved: a diagnosis plus a clear next step → update and close.
  if (extraction.diagnosis != null && extraction.nextStep != null) {
    return {
      actionType: "update_record",
      params: { diagnosis: extraction.diagnosis, nextStep: extraction.nextStep },
      rationale: "Call produced a diagnosis and a clear next step; updating the record and closing.",
      nextState: "closed",
    };
  }

  // 8. Nothing actionable ("okay danke") → escalate to a human.
  return {
    actionType: "escalate_human",
    params: { reason: "no_actionable_outcome", diagnosis: extraction.diagnosis },
    rationale: "Call left no diagnosis or next step the agent can act on; escalating to a human.",
    nextState: "needs_human",
  };
}
