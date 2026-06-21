import { CASE_STATES, type CaseState, type Scorecard } from "@/lib/types";

export type ColorToken = "green" | "amber" | "escalate" | "ink-faint";
export type Pip = { letter: "D" | "R" | "Dx" | "N"; ok: boolean };

type ScorecardLike = Partial<Scorecard> | null | undefined;

/** D·R·Dx·N pips from a scorecard, or null when the call is unscored. */
export function pipsFromScorecard(sc: ScorecardLike): Pip[] | null {
  if (!sc) return null;
  return [
    { letter: "D", ok: Boolean(sc.disclosedAiFirst) },
    { letter: "R", ok: Boolean(sc.maloReadbackCorrect) },
    { letter: "Dx", ok: Boolean(sc.hasDiagnosis) },
    { letter: "N", ok: Boolean(sc.hasNextStep) },
  ];
}

/** Helga score with a colour band. >=7 green, 5-6 amber, <5 red, null -> dash. */
export function helgaDisplay(sc: ScorecardLike): { value: string; color: ColorToken } {
  const score = sc?.helgaScore;
  if (typeof score !== "number") return { value: "—", color: "ink-faint" };
  const color: ColorToken = score >= 7 ? "green" : score >= 5 ? "amber" : "escalate";
  return { value: String(score), color };
}

export function callOutcome(sc: ScorecardLike): "cleared" | "escalated" {
  return sc?.winCondition ? "cleared" : "escalated";
}

/** Normalise a status string to a known lane, defaulting to "open". */
export function laneFor(status: string): CaseState {
  return (CASE_STATES as readonly string[]).includes(status) ? (status as CaseState) : "open";
}
