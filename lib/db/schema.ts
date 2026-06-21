import {
  pgTable,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  primaryKey,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// World entities (German energy market). See spec §5.
// ---------------------------------------------------------------------------

export const suppliers = pgTable("suppliers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  isSelf: boolean("is_self").notNull().default(false), // Nomos = true
});

export const dsos = pgTable("dsos", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  ivrMenu: jsonb("ivr_menu"), // optional menu hints: [{ digit, label }]
});

export const meterOperators = pgTable("meter_operators", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
});

export const marketLocations = pgTable("market_locations", {
  id: text("id").primaryKey(), // 11-digit MaLo
  address: text("address").notNull(),
  dsoId: text("dso_id")
    .notNull()
    .references(() => dsos.id),
});

export const meters = pgTable("meters", {
  meterNumber: text("meter_number").primaryKey(),
  maloId: text("malo_id")
    .notNull()
    .references(() => marketLocations.id),
  meterOperatorId: text("meter_operator_id")
    .notNull()
    .references(() => meterOperators.id),
  status: text("status").notNull().default("active"), // active | removed | construction
});

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  address: text("address").notNull(), // Lieferadresse
  billingAddress: text("billing_address"), // Rechnungsadresse (may differ)
  status: text("status").notNull().default("active"), // active|incomplete|needs_info|onboarding|blocked
  supplierId: text("supplier_id")
    .notNull()
    .references(() => suppliers.id),
  maloId: text("malo_id")
    .notNull()
    .references(() => marketLocations.id),
});

export const supplierDsos = pgTable(
  "supplier_dsos",
  {
    supplierId: text("supplier_id").notNull().references(() => suppliers.id),
    dsoId: text("dso_id").notNull().references(() => dsos.id),
  },
  (t) => ({ pk: primaryKey({ columns: [t.supplierId, t.dsoId] }) }),
);

// ---------------------------------------------------------------------------
// Work + history. See spec §5–§7.
// ---------------------------------------------------------------------------

export const cases = pgTable("cases", {
  id: text("id").primaryKey(),
  customerId: text("customer_id")
    .notNull()
    .references(() => users.id),
  intent: text("intent").notNull(),
  source: text("source").notNull(), // customer | system
  title: text("title").notNull(),
  description: text("description"),
  priority: text("priority").notNull().default("medium"),
  status: text("status").notNull().default("open"),
  currentCounterpartyType: text("current_counterparty_type"), // dso | supplier | meter_operator
  currentCounterpartyId: text("current_counterparty_id"),
  groundTruth: jsonb("ground_truth"), // keyed by counterparty (spec §4)
  registrationStatus: text("registration_status"), // pending | failed | resubmitted | confirmed
  missingFields: jsonb("missing_fields"), // string[]
  finalReport: text("final_report"),
  nextAction: jsonb("next_action"),
  summary: jsonb("summary"), // CaseSummary — running structured state (layer 1)
  summaryNarrative: text("summary_narrative"), // human/prompt prose (layer 2)
  summaryUpdatedAt: timestamp("summary_updated_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  closedAt: timestamp("closed_at"),
});

export const calls = pgTable("calls", {
  id: text("id").primaryKey(),
  caseId: text("case_id")
    .notNull()
    .references(() => cases.id),
  counterpartyType: text("counterparty_type").notNull(),
  counterpartyId: text("counterparty_id"),
  toNumber: text("to_number"),
  fromNumber: text("from_number"),
  elevenlabsConversationId: text("elevenlabs_conversation_id"),
  twilioCallSid: text("twilio_call_sid"),
  status: text("status").notNull().default("queued"),
  transcriptDe: jsonb("transcript_de"), // [{ role, text }]
  transcriptEn: jsonb("transcript_en"),
  extraction: jsonb("extraction"),
  scorecard: jsonb("scorecard"),
  note: text("note"),
  recordingUrl: text("recording_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  endedAt: timestamp("ended_at"),
});

export const reminders = pgTable("reminders", {
  id: text("id").primaryKey(),
  caseId: text("case_id")
    .notNull()
    .references(() => cases.id),
  dueAt: timestamp("due_at").notNull(),
  reason: text("reason").notNull(),
  context: text("context"),
  status: text("status").notNull().default("pending"), // pending | fired | done | cancelled
  fromCallId: text("from_call_id"),
});

export const actions = pgTable("actions", {
  id: text("id").primaryKey(),
  caseId: text("case_id")
    .notNull()
    .references(() => cases.id),
  seq: integer("seq").notNull(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  fromCallId: text("from_call_id"),
  result: text("result").notNull().default("success"), // success | failed | pending
  actor: text("actor").notNull().default("AI agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
