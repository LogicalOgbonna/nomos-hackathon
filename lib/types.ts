import { z } from "zod";

// ---------------------------------------------------------------------------
// Cross-unit contract. Every Phase 1 unit imports from here. See spec §5–§9.
// ---------------------------------------------------------------------------

export const INTENTS = [
  "supplier_change",
  "contract_termination",
  "grid_fee_reduction",
  "solar_feedin",
  "missing_info",
  "registration_failure",
] as const;
export type Intent = (typeof INTENTS)[number];

export const CASE_STATES = [
  "open",
  "calling",
  "processing",
  "waiting",
  "needs_human",
  "closed",
] as const;
export type CaseState = (typeof CASE_STATES)[number];

export const COUNTERPARTIES = ["dso", "supplier", "meter_operator"] as const;
export type Counterparty = (typeof COUNTERPARTIES)[number];

// --- Transcript ---
export const TranscriptTurnSchema = z.object({
  role: z.enum(["agent", "clerk"]),
  text: z.string(),
});
export type TranscriptTurn = z.infer<typeof TranscriptTurnSchema>;
export type Transcript = TranscriptTurn[];

// --- What an agent extracts from a finished call (spec §5 Call.extraction) ---
export const ExtractionSchema = z.object({
  diagnosis: z.string().nullable(),
  nextStep: z.string().nullable(),
  maloConfirmed: z.string().nullable(),
  referenceNumber: z.string().nullable(),
  readbackCorrect: z.boolean(),
  disclosedAiFirst: z.boolean(),
  handsOffTo: z.enum(COUNTERPARTIES).nullable(),
  needsCallback: z.object({ days: z.number() }).nullable(),
  revealedValue: z.string().nullable(), // billing address / missing field / corrected MaLo
});
export type Extraction = z.infer<typeof ExtractionSchema>;

// --- The brain's decision (spec §7) ---
export const ACTION_TYPES = [
  "place_followup_call",
  "update_record",
  "retrigger_registration",
  "create_reminder",
  "handoff_email",
  "escalate_human",
  "close",
] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export const DecisionSchema = z.object({
  actionType: z.enum(ACTION_TYPES),
  params: z.record(z.any()),
  rationale: z.string(),
  nextState: z.enum(["calling", "waiting", "needs_human", "closed"]),
});
export type Decision = z.infer<typeof DecisionSchema>;

// --- Action log types (spec §6) ---
export const ACTION_LOG_TYPES = [
  "placed_call",
  "recorded_outcome",
  "updated_record",
  "retriggered_registration",
  "created_reminder",
  "handed_off_to_email_agent",
  "escalated_to_human",
  "closed_case",
] as const;
export type ActionLogType = (typeof ACTION_LOG_TYPES)[number];

// Maps a brain decision verb to the past-tense action-log type (plan §7 note).
export const DECISION_TO_ACTION_LOG: Record<ActionType, ActionLogType> = {
  place_followup_call: "placed_call",
  update_record: "updated_record",
  retrigger_registration: "retriggered_registration",
  create_reminder: "created_reminder",
  handoff_email: "handed_off_to_email_agent",
  escalate_human: "escalated_to_human",
  close: "closed_case",
};

// --- Ground truth, keyed by counterparty (spec §4) ---
export const GroundTruthLegSchema = z.object({
  requires: z.string().optional(),
  reveals: z.string(),
  directsTo: z.enum(COUNTERPARTIES).nullable().optional(),
  callbackDays: z.number().nullable().optional(),
});
export type GroundTruthLeg = z.infer<typeof GroundTruthLegSchema>;
export type GroundTruth = Partial<Record<Counterparty, GroundTruthLeg>>;

// --- Scorecard (spec §9) ---
export const ScorecardSchema = z.object({
  disclosedAiFirst: z.boolean(),
  hasDiagnosis: z.boolean(),
  hasNextStep: z.boolean(),
  maloReadbackCorrect: z.boolean(),
  winCondition: z.boolean(), // diagnosis AND next step
  helgaScore: z.number().nullable(), // 0-10, from the LLM judge
  judgeNotes: z.string().nullable(),
});
export type Scorecard = z.infer<typeof ScorecardSchema>;

// --- Case summary (running state, re-derived from history; spec: summary layer) ---
export const CaseSummarySchema = z.object({
  status: z.string(),
  intent: z.string(),
  currentCounterparty: z
    .object({ type: z.enum(COUNTERPARTIES), name: z.string() })
    .nullable(),
  registrationStatus: z.string().nullable(),
  factsLearned: z.array(z.string()),
  openQuestions: z.array(z.string()),
  callsPlaced: z.number(),
  lastOutcome: z.string().nullable(),
  nextAction: z.string().nullable(),
});
export type CaseSummary = z.infer<typeof CaseSummarySchema>;

export const USER_STATUSES = [
  "active",
  "incomplete",
  "needs_info",
  "onboarding",
  "blocked",
] as const;
export type UserStatus = (typeof USER_STATUSES)[number];
