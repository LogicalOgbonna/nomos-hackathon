import type { Extraction, Scorecard } from "@/lib/types";

/**
 * Objective answer-key scoring of a finished call (spec §9).
 *
 * PURE — no DB, no network. The subjective layer (`helgaScore`, `judgeNotes`)
 * is left `null` here and filled in later by the LLM judge (see judge.ts).
 *
 * Checks (spec §9):
 * - disclosedAiFirst:  did the agent disclose "I am an AI" first?
 * - hasDiagnosis:      did we leave with a diagnosis?
 * - hasNextStep:       did we leave with a next step?
 * - maloReadbackCorrect: was the MaLo read back correctly (and, if we hold the
 *   ground-truth MaLo, did the confirmed value match it)?
 * - winCondition:      diagnosis AND next step (not just "okay danke").
 */
export function score(args: {
  extraction: Extraction;
  groundTruthMalo?: string;
}): Omit<Scorecard, "helgaScore" | "judgeNotes"> & {
  helgaScore: null;
  judgeNotes: null;
} {
  const { extraction, groundTruthMalo } = args;

  const disclosedAiFirst = extraction.disclosedAiFirst;
  const hasDiagnosis = !!extraction.diagnosis;
  const hasNextStep = !!extraction.nextStep;

  const maloReadbackCorrect =
    extraction.readbackCorrect &&
    (groundTruthMalo ? extraction.maloConfirmed === groundTruthMalo : true);

  const winCondition = hasDiagnosis && hasNextStep;

  return {
    disclosedAiFirst,
    hasDiagnosis,
    hasNextStep,
    maloReadbackCorrect,
    winCondition,
    helgaScore: null,
    judgeNotes: null,
  };
}
