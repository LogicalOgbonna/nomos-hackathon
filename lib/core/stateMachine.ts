import type { CaseState } from "@/lib/types";

/**
 * Legal state transitions for a case (spec §7).
 *
 *   open      → calling
 *   calling   → processing
 *   processing→ { calling | waiting | needs_human | closed }
 *   waiting   → calling
 *   needs_human → (terminal for the autonomous loop)
 *   closed      → (terminal)
 */
export const LEGAL_TRANSITIONS: Record<CaseState, CaseState[]> = {
  open: ["calling"],
  calling: ["processing"],
  processing: ["calling", "waiting", "needs_human", "closed"],
  waiting: ["calling"],
  needs_human: [],
  closed: [],
};

/**
 * Validate and perform a case state transition.
 * Returns `to` when the move is legal; throws otherwise.
 */
export function transition(from: CaseState, to: CaseState): CaseState {
  const allowed = LEGAL_TRANSITIONS[from];
  if (!allowed || !allowed.includes(to)) {
    throw new Error(
      `Illegal state transition: ${from} → ${to}. ` +
        `Legal targets from "${from}": ${
          allowed && allowed.length ? allowed.join(", ") : "(none)"
        }.`,
    );
  }
  return to;
}
