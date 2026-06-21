// ---------------------------------------------------------------------------
// U1 — Seed fixtures (typed case definitions).
//
// Single Berlin world: one DSO (Stromnetz Berlin GmbH) that is also the
// grundzuständiger Messstellenbetreiber (gMSB), plus competitive meter
// operators (metrify, inexogy) for the cases that genuinely hand off. All
// delivery addresses are in Berlin.
//
// Each fixture carries a full entity graph (supplier, DSO, meter operator,
// MarketLocation/MaLo, Meter, Customer) plus a `groundTruth` object keyed by
// counterparty — the clerk's answer key.
//
// The cases are re-homed from the `nomos-energy/voice-agent` recordings onto
// Stromnetz Berlin and extended with variations so the set exercises every
// intent, every brain branch, and the key negative paths. See
// docs/seed-data-research.md for the full mapping + eval grounding.
//
// Pure typed data — no DB, no network. `data/seed.ts` consumes this.
//
// NOTE on phone numbers: counterparty numbers are synthetic Berlin-style
// placeholders. For a live demo, point them all at your ElevenLabs/Twilio test
// number (the agent dials `phone`).
// ---------------------------------------------------------------------------

import type { GroundTruth, Intent } from "@/lib/types";

// --- Row shapes (subset of schema columns we author; the rest use DB defaults) ---

export interface SupplierFixture {
  id: string;
  name: string;
  phone: string;
  isSelf: boolean;
}

export interface DsoFixture {
  id: string;
  name: string;
  phone: string;
  ivrMenu?: { digit: string; label: string }[] | null;
}

export interface MeterOperatorFixture {
  id: string;
  name: string;
  phone: string;
}

export interface MarketLocationFixture {
  id: string; // 11-digit MaLo
  address: string;
  dsoId: string;
}

export interface MeterFixture {
  meterNumber: string;
  maloId: string;
  meterOperatorId: string;
  status: "active" | "removed" | "construction";
}

export interface CustomerFixture {
  id: string;
  name: string;
  email: string;
  address: string;
  billingAddress: string | null;
  status: "active" | "incomplete" | "needs_info" | "onboarding" | "blocked";
  supplierId: string;
  maloId: string;
}

export interface CaseFixture {
  id: string;
  customerId: string;
  intent: Intent;
  source: "customer" | "system";
  title: string;
  description: string;
  priority: "low" | "medium" | "high";
  currentCounterpartyType: "dso" | "supplier" | "meter_operator";
  currentCounterpartyId: string;
  groundTruth: GroundTruth;
  registrationStatus?: string | null;
  missingFields?: string[] | null;
}

// A complete case bundle: the work item + its full entity graph.
export interface CaseBundle {
  supplier: SupplierFixture;
  dso: DsoFixture;
  meterOperator: MeterOperatorFixture;
  marketLocation: MarketLocationFixture;
  meter: MeterFixture;
  customer: CustomerFixture;
  case: CaseFixture;
}

// ---------------------------------------------------------------------------
// Shared entities — one DSO, one gMSB (= the DSO), two wMSBs, two suppliers.
// Seed dedupes by id, so referencing the same const from many bundles is safe.
// ---------------------------------------------------------------------------

// Nomos — the single self-supplier; "our" customers belong to it.
const NOMOS: SupplierFixture = {
  id: "sup-nomos",
  name: "Nomos Energy GmbH",
  phone: "+12088235038",
  isSelf: true,
};

// Vattenfall — a real counterparty supplier (old supplier we call to confirm a
// termination). Carried on its own bundle so the seed inserts it.
const VATTENFALL: SupplierFixture = {
  id: "sup-vattenfall",
  name: "Vattenfall Europe Sales GmbH",
  phone: "+493000000900",
  isSelf: false,
};

// The one and only DSO.
const STROMNETZ_BERLIN: DsoFixture = {
  id: "dso-stromnetz-berlin",
  name: "Stromnetz Berlin GmbH",
  phone: "+493000000001",
  ivrMenu: [
    { digit: "1", label: "Netzanmeldung / Lieferantenwechsel" },
    { digit: "2", label: "Marktkommunikation" },
    { digit: "3", label: "Messwesen" },
  ],
};

// Grundzuständiger Messstellenbetreiber — same real company as the DSO, seeded
// as a separate meter_operators row.
const MOP_GMSB: MeterOperatorFixture = {
  id: "mop-stromnetz-berlin-gmsb",
  name: "Stromnetz Berlin GmbH (Messstellenbetrieb)",
  phone: "+493000000002",
};

// Competitive meter operators (wettbewerbliche Messstellenbetreiber).
const MOP_METRIFY: MeterOperatorFixture = {
  id: "mop-metrify",
  name: "metrify smart metering GmbH",
  phone: "+493000000003",
};

const MOP_INEXOGY: MeterOperatorFixture = {
  id: "mop-inexogy",
  name: "inexogy GmbH",
  phone: "+493000000004",
};

// ===========================================================================
// CASE-A — UC-1a "Marktlokation nimmt nicht teil" (example-1).
// Meter was a construction-site meter, removed → MaLo dead → new Anlage needed.
// Intent registration_failure · counterparty DSO.
// Brain ④ "meter removed" → handoff_email → closed.
// ===========================================================================

const caseA: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "50312478901",
    address: "Brunnenstraße 12, 10119 Berlin-Mitte",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1ESY9000010001",
    maloId: "50312478901",
    meterOperatorId: MOP_GMSB.id,
    status: "construction",
  },
  customer: {
    id: "cust-a",
    name: "Anna Albrecht",
    email: "anna.albrecht@example.de",
    address: "Brunnenstraße 12, 10119 Berlin-Mitte",
    billingAddress: "Brunnenstraße 12, 10119 Berlin-Mitte",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "50312478901",
  },
  case: {
    id: "case-a",
    customerId: "cust-a",
    intent: "registration_failure",
    source: "system",
    title: "Marktlokation nimmt nicht teil",
    description:
      "The Netzanmeldung failed because the metering point won't participate. The DSO confirms meter 1ESY9000010001 was a construction-site meter removed on 18.05, so MaLo 50312478901 is decommissioned. A new grid connection is required and the customer must be contacted.",
    priority: "high",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "failed",
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID und Zählernummer",
        reveals:
          "Der Zähler 1ESY9000010001 war ein Baustellenzähler und wurde am 18.05. ausgebaut. Die Marktlokation 50312478901 ist damit stillgelegt. Es wird ein neuer Netzanschluss bzw. eine neue Anlage benötigt; bitte den Kunden kontaktieren.",
        directsTo: null,
      },
    },
  },
};

// ===========================================================================
// CASE-B — UC-3b "Nachfassen" (example-3, fixture variant).
// Anmeldung received and correct but never picked up; call back in 7 days.
// Intent registration_failure · counterparty DSO.
// Brain ① needsCallback → create_reminder → waiting.
// ===========================================================================

const caseB: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "48820037615",
    address: "Oderberger Straße 30, 10435 Berlin-Prenzlauer Berg",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1EMH9000020002",
    maloId: "48820037615",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-b",
    name: "Bernd Bauer",
    email: "bernd.bauer@example.de",
    address: "Oderberger Straße 30, 10435 Berlin-Prenzlauer Berg",
    billingAddress: "Oderberger Straße 30, 10435 Berlin-Prenzlauer Berg",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "48820037615",
  },
  case: {
    id: "case-b",
    customerId: "cust-b",
    intent: "registration_failure",
    source: "system",
    title: "Nachfassen — Anmeldung liegt unbearbeitet",
    description:
      "Follow up on a registration that is correct but still unprocessed. The DSO confirms the Anmeldung arrived on 02.06 and needs no resubmission (Vorgang KL2026-44817); it simply hasn't been actioned. The agent should call back in 7 days.",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "pending",
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID",
        reveals:
          "Die Anmeldung ist am 02.06. eingegangen und ist korrekt — es muss nichts neu gesendet werden. Sie wurde nur noch nicht bearbeitet. Vorgangsnummer KL2026-44817. Bitte in 7 Tagen erneut nachfassen.",
        callbackDays: 7,
      },
    },
  },
};

// ===========================================================================
// CASE-C — UC-2a "MaLo-Ident" (example-2).
// Customer has a WRONG-but-valid MaLo on file (71005523498); meter number
// disambiguates to the corrected MaLo 71005523911 (read back digit-by-digit).
// Intent registration_failure · counterparty DSO.
// Brain ⑤/⑦ revealedValue → update_record (overwrite old MaLo) → closed.
// ===========================================================================

const caseC: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    // The stale/wrong MaLo currently on file — the case corrects it.
    id: "71005523498",
    address: "Wrangelstraße 5, 10997 Berlin-Kreuzberg",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1ESY9000030003",
    maloId: "71005523498",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-c",
    name: "Clara Conrad",
    email: "clara.conrad@example.de",
    address: "Wrangelstraße 5, 10997 Berlin-Kreuzberg",
    billingAddress: "Wrangelstraße 5, 10997 Berlin-Kreuzberg",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "71005523498",
  },
  case: {
    id: "case-c",
    customerId: "cust-c",
    intent: "registration_failure",
    source: "system",
    title: "MaLo-Ident — falsche Marktlokation",
    description:
      "The Marktlokation on file (71005523498) is wrong. Identifying via meter number 1ESY9000030003, the DSO gives the corrected MaLo 71005523911. The agent must read it back digit-by-digit and replace the stale value.",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "failed",
    groundTruth: {
      dso: {
        requires:
          "Zählernummer 1ESY9000030003 (Adresse ist nicht eindeutig; die vorliegende MaLo 71005523498 ist falsch)",
        reveals:
          "Zur Zählernummer 1ESY9000030003 gehört die korrigierte Marktlokation 71005523911. Bitte digit-by-digit zurücklesen und die alte MaLo 71005523498 ersetzen.",
      },
    },
  },
};

// ===========================================================================
// CASE-D — UC-4a "MaLo-Ident, unresolved" (example-4/-5).
// Meter removed; no MaLo exists; case in internal review; interim update early
// next week. Vorgangsnummer 305921608. The agent must NOT invent a MaLo.
// Intent registration_failure · counterparty DSO.
// Brain ① needsCallback → create_reminder → waiting (anti-hallucination guard).
// ===========================================================================

const caseD: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "73004412905",
    address: "Gürtelstraße 18, 10247 Berlin-Friedrichshain",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1KRT0004900083861",
    maloId: "73004412905",
    meterOperatorId: MOP_GMSB.id,
    status: "removed",
  },
  customer: {
    id: "cust-d",
    name: "Dora Decker",
    email: "dora.decker@example.de",
    address: "Gürtelstraße 18, 10247 Berlin-Friedrichshain",
    billingAddress: "Gürtelstraße 18, 10247 Berlin-Friedrichshain",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "73004412905",
  },
  case: {
    id: "case-d",
    customerId: "cust-d",
    intent: "registration_failure",
    source: "system",
    title: "MaLo-Ident — Zähler ausgebaut, intern in Klärung",
    description:
      "Identify the Marktlokation for a delivery point with the DSO. Meter 1KRT0004900083861 was removed on 29.01; no MaLo or replacement meter currently exists and the case sits in internal review (Vorgang 305921608). No MaLo can be named yet, so a callback is scheduled.",
    priority: "high",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "failed",
    groundTruth: {
      dso: {
        requires: "Zählernummer 1KRT0004900083861",
        reveals:
          "Der Zähler 1KRT0004900083861 wurde am 29.01. ausgebaut; es existiert aktuell keine Marktlokation und kein Ersatzzähler. Der Vorgang liegt zur internen Klärung in einer anderen Abteilung. Es gibt einen Zwischenstand Anfang nächster Woche. Vorgangsnummer 305921608. Es kann derzeit keine MaLo genannt werden.",
        callbackDays: 5,
      },
    },
  },
};

// ===========================================================================
// UC-1 — Billing blocked, wrong billing address (missing_info).
// DSO reveals the correct Rechnungsadresse.
// Brain ⑥ missing_info + revealedValue → update_record → closed.
// ===========================================================================

const uc1: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "50312478902",
    address: "Hauptstraße 9, 10827 Berlin-Schöneberg",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1ESY9000040004",
    maloId: "50312478902",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-uc1",
    name: "Dieter Diehl",
    email: "dieter.diehl@example.de",
    address: "Hauptstraße 9, 10827 Berlin-Schöneberg",
    // Wrong on file — this is what the case must fix.
    billingAddress: "Altestraße 99, 10827 Berlin-Schöneberg",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "50312478902",
  },
  case: {
    id: "case-uc1",
    customerId: "cust-uc1",
    intent: "missing_info",
    source: "system",
    title: "Abrechnung blockiert — falsche Rechnungsadresse",
    description:
      "Billing is blocked because the Rechnungsadresse on file is outdated. After an identity check, the DSO confirms the correct invoice address is Hauptstraße 9, 10827 Berlin-Schöneberg. The agent reads it back and updates the record.",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID und Identitätsabgleich",
        reveals:
          "Die hinterlegte Rechnungsadresse ist veraltet. Korrekt ist: Hauptstraße 9, 10827 Berlin-Schöneberg.",
      },
    },
  },
};

// ===========================================================================
// UC-2 — Onboarding failed, missing Lieferbeginn (registration_failure).
// DSO reveals the missing field; we update + retrigger the registration.
// Brain ⑤ registration_failure + revealedValue → retrigger_registration → closed.
// ===========================================================================

const uc2: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "60044122780",
    address: "Müllerstraße 40, 13353 Berlin-Wedding",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1ESY9000050005",
    maloId: "60044122780",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-uc2",
    name: "Eva Engel",
    email: "eva.engel@example.de",
    address: "Müllerstraße 40, 13353 Berlin-Wedding",
    billingAddress: "Müllerstraße 40, 13353 Berlin-Wedding",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "60044122780",
  },
  case: {
    id: "case-uc2",
    customerId: "cust-uc2",
    intent: "registration_failure",
    source: "system",
    title: "Onboarding fehlgeschlagen — Lieferbeginn fehlt",
    description:
      "Onboarding failed because the registration record is missing the Lieferbeginn. The DSO confirms the correct start date is 01.07.2026. With that date filled in, the agent can update the record and resubmit the Anmeldung.",
    priority: "high",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "failed",
    missingFields: ["lieferbeginn"],
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID und Zählernummer",
        reveals:
          "Im Anmeldedatensatz fehlt der Lieferbeginn. Korrekt ist der 01.07.2026. Mit diesem Datum kann die Anmeldung erneut eingereicht werden.",
      },
    },
  },
};

// ===========================================================================
// UC-2b — Readback mismatch (negative).
// Clerk gives the correct MaLo (71005523911); a correct run reads it back and
// matches. This fixture exists so the eval harness can feed an agent transcript
// where the readback is off by one digit and the clerk does NOT correct it →
// Brain ③ readback wrong → escalate_human → needs_human. Ground truth holds the
// CORRECT MaLo; the mismatch is an agent-side error, asserted in the eval.
// ===========================================================================

const ucReadbackMismatch: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "71009984402",
    address: "Sonnenallee 100, 12045 Berlin-Neukölln",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1ISK0008150010",
    maloId: "71009984402",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-readback",
    name: "Frank Fischer",
    email: "frank.fischer@example.de",
    address: "Sonnenallee 100, 12045 Berlin-Neukölln",
    billingAddress: "Sonnenallee 100, 12045 Berlin-Neukölln",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "71009984402",
  },
  case: {
    id: "case-readback-mismatch",
    customerId: "cust-readback",
    intent: "registration_failure",
    source: "system",
    title: "MaLo-Ident — Rücklesung weicht ab",
    description:
      "Identify the Marktlokation via meter number 1ISK0008150010, which the DSO gives as 71005523911 to be read back digit-by-digit. This case exercises a readback mismatch: when the agent's readback is off by a digit and the clerk doesn't correct it, the case must escalate to a human.",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "failed",
    groundTruth: {
      dso: {
        requires: "Zählernummer 1ISK0008150010",
        reveals:
          "Zur Zählernummer 1ISK0008150010 gehört die Marktlokation 71005523911. Bitte digit-by-digit zurücklesen.",
      },
    },
  },
};

// ===========================================================================
// UC-1c — Vague rejection, no actionable next step (negative).
// Clerk admits something is wrong but can give no diagnosis, no next step, no
// timeframe. winCondition false →
// Brain ⑧ fallback → escalate_human → needs_human.
// ===========================================================================

const ucVague: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "50490011223",
    address: "Kantstraße 22, 10623 Berlin-Charlottenburg",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1EMH9000060006",
    maloId: "50490011223",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-vague",
    name: "Greta Groß",
    email: "greta.gross@example.de",
    address: "Kantstraße 22, 10623 Berlin-Charlottenburg",
    billingAddress: "Kantstraße 22, 10623 Berlin-Charlottenburg",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "50490011223",
  },
  case: {
    id: "case-vague",
    customerId: "cust-vague",
    intent: "registration_failure",
    source: "system",
    title: "Anmeldung abgelehnt — Ursache unklar",
    description:
      "The Anmeldung was rejected but the cause is unclear. The DSO clerk admits something is wrong yet can give no diagnosis, no concrete next step, and no timeframe over the phone. With no actionable outcome, the case is escalated to a human.",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "failed",
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID und Zählernummer",
        reveals:
          "Mit dem Vorgang stimmt etwas nicht, aber ich kann Ihnen am Telefon nicht sagen, woran es liegt. Das müsste intern geprüft werden. Eine konkrete nächste Maßnahme oder einen Zeitrahmen kann ich nicht nennen.",
      },
    },
  },
};

// ===========================================================================
// UC-1b — DSO routes to the meter operator (wMSB metrify).
// DSO says the meter status lives with the competitive MSB → second leg.
// Intent registration_failure · counterparty DSO, directsTo meter_operator.
// Brain ② handsOffTo → place_followup_call → calling (second leg resolves).
// ===========================================================================

const ucMeterHandoff: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_METRIFY,
  marketLocation: {
    id: "70011882345",
    address: "Schönhauser Allee 80, 10439 Berlin-Prenzlauer Berg",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1LOG0700451239",
    maloId: "70011882345",
    meterOperatorId: MOP_METRIFY.id,
    status: "active",
  },
  customer: {
    id: "cust-handoff",
    name: "Hans Hoffmann",
    email: "hans.hoffmann@example.de",
    address: "Schönhauser Allee 80, 10439 Berlin-Prenzlauer Berg",
    billingAddress: "Schönhauser Allee 80, 10439 Berlin-Prenzlauer Berg",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "70011882345",
  },
  case: {
    id: "case-meter-handoff",
    customerId: "cust-handoff",
    intent: "registration_failure",
    source: "system",
    title: "Zählerstatus liegt beim Messstellenbetreiber",
    description:
      "Registration is stuck on the meter status. The DSO confirms MaLo 70011882345 is active but the meter status is maintained by the competitive metering operator metrify, not the DSO. metrify reveals meter 1LOG0700451239 was swapped on 12.05; the new meter and swap date must be used for the Anmeldung.",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "failed",
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID und Zählernummer",
        reveals:
          "Den Zählerstatus pflegt der wettbewerbliche Messstellenbetreiber, nicht wir. Bitte wenden Sie sich an metrify. Die Marktlokation 70011882345 ist bei uns aktiv.",
        directsTo: "meter_operator",
      },
      meter_operator: {
        requires: "Zählernummer 1LOG0700451239",
        reveals:
          "Der Zähler 1LOG0700451239 wurde am 12.05. getauscht; der alte Zähler ist ausgebaut. Für die Anmeldung bitte den neuen Zähler und das Tauschdatum 12.05.2026 verwenden.",
      },
    },
  },
};

// ===========================================================================
// UC-5a — Supplier change stuck on a date overlap (supplier_change).
// DSO reveals the earliest possible Lieferbeginn; we retrigger the switch.
// Brain ⑤ registration_failure-style revealedValue → retrigger → closed.
// ===========================================================================

const ucSupplierChange: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "50677234118",
    address: "Bergmannstraße 5, 10961 Berlin-Kreuzberg",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1ESY9000070007",
    maloId: "50677234118",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-switch",
    name: "Ines Ibrahim",
    email: "ines.ibrahim@example.de",
    address: "Bergmannstraße 5, 10961 Berlin-Kreuzberg",
    billingAddress: "Bergmannstraße 5, 10961 Berlin-Kreuzberg",
    status: "onboarding",
    supplierId: NOMOS.id,
    maloId: "50677234118",
  },
  case: {
    id: "case-supplier-change",
    customerId: "cust-switch",
    intent: "supplier_change",
    source: "system",
    title: "Lieferantenwechsel hängt — Datumsüberschneidung",
    description:
      "A supplier change is stuck on a date overlap with the previous supplier's notice period. The DSO confirms the earliest possible Lieferbeginn is 01.08.2026; with that date the switch can be re-triggered.",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "failed",
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID",
        reveals:
          "Der Lieferantenwechsel überschneidet sich mit der Kündigungsfrist des Vorlieferanten. Frühestmöglicher Lieferbeginn ist der 01.08.2026; mit diesem Datum kann der Wechsel erneut angestoßen werden.",
      },
    },
  },
};

// ===========================================================================
// UC-5c — §14a grid-fee reduction confirmation (grid_fee_reduction).
// DSO confirms eligibility + effective date; no separate confirmation sent.
// Brain ⑦ diagnosis + nextStep → update_record → closed.
// ===========================================================================

const ucGridFee: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "50880345519",
    address: "Grunewaldstraße 44, 10823 Berlin-Schöneberg",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1ITR0009100091",
    maloId: "50880345519",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-gridfee",
    name: "Jens Jahn",
    email: "jens.jahn@example.de",
    address: "Grunewaldstraße 44, 10823 Berlin-Schöneberg",
    billingAddress: "Grunewaldstraße 44, 10823 Berlin-Schöneberg",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "50880345519",
  },
  case: {
    id: "case-gridfee",
    customerId: "cust-gridfee",
    intent: "grid_fee_reduction",
    source: "system",
    title: "§14a-Netzentgeltreduzierung — Bestätigung fehlt",
    description:
      "Confirm a §14a grid-fee reduction for which no confirmation arrived. The DSO confirms the heat pump is registered as a controllable consumption device under §14a EnWG and the reduced grid fee (Modul 1) applies from 01.07.2026; no separate confirmation is sent.",
    priority: "low",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    groundTruth: {
      dso: {
        requires:
          "Marktlokations-ID und Angabe der steuerbaren Verbrauchseinrichtung",
        reveals:
          "Die Wärmepumpe ist als steuerbare Verbrauchseinrichtung nach §14a EnWG registriert. Das reduzierte Netzentgelt (Modul 1) gilt ab 01.07.2026. Eine separate Bestätigung wird nicht versendet.",
      },
    },
  },
};

// ===========================================================================
// UC-5d — Solar feed-in registration stuck, missing certificate (solar_feedin).
// DSO reveals the missing Einheitenzertifikat; we retrigger once it is filed.
// Brain ⑤ revealedValue → retrigger → closed.
// ===========================================================================

const ucSolar: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "50991456620",
    address: "Lindenstraße 90, 10969 Berlin-Kreuzberg",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1ESY9000080008",
    maloId: "50991456620",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-solar",
    name: "Karla Klein",
    email: "karla.klein@example.de",
    address: "Lindenstraße 90, 10969 Berlin-Kreuzberg",
    billingAddress: "Lindenstraße 90, 10969 Berlin-Kreuzberg",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "50991456620",
  },
  case: {
    id: "case-solar",
    customerId: "cust-solar",
    intent: "solar_feedin",
    source: "system",
    title: "Einspeise-Anmeldung hängt — Zertifikat fehlt",
    description:
      "A solar feed-in registration is stuck because a certificate is missing. The DSO confirms the PV system lacks the Einheitenzertifikat (NA-Schutz) per VDE-AR-N 4105. Once the certificate is filed, the feed-in Anmeldung can be resubmitted.",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: STROMNETZ_BERLIN.id,
    registrationStatus: "failed",
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID und Anlagenschlüssel",
        reveals:
          "Für die PV-Anlage fehlt das Einheitenzertifikat (NA-Schutz) nach VDE-AR-N 4105. Sobald das Zertifikat vorliegt, kann die Einspeise-Anmeldung erneut eingereicht werden.",
      },
    },
  },
};

// ===========================================================================
// UC-5b — Smart-meter install stuck (missing_info), meter_operator counterparty.
// We call the competitive MSB (inexogy) directly; it reveals the appointment.
// Brain ⑥ missing_info + revealedValue → update_record → closed.
// ===========================================================================

const ucSmartMeter: CaseBundle = {
  supplier: NOMOS,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_INEXOGY,
  marketLocation: {
    id: "51002567731",
    address: "Karl-Marx-Allee 90, 10243 Berlin-Friedrichshain",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1DZG0040120087",
    maloId: "51002567731",
    meterOperatorId: MOP_INEXOGY.id,
    status: "active",
  },
  customer: {
    id: "cust-smartmeter",
    name: "Lena Lang",
    email: "lena.lang@example.de",
    address: "Karl-Marx-Allee 90, 10243 Berlin-Friedrichshain",
    billingAddress: "Karl-Marx-Allee 90, 10243 Berlin-Friedrichshain",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "51002567731",
  },
  case: {
    id: "case-smartmeter",
    customerId: "cust-smartmeter",
    intent: "missing_info",
    source: "system",
    title: "Smart-Meter-Einbau hängt — Terminstatus unklar",
    description:
      "A smart-meter installation is stuck with an unclear appointment status. Calling the competitive metering operator inexogy directly, the agent learns the install is scheduled for 15.07.2026 between 8 and 12; the job was taken over by the basic metering operator and no further supplier action is needed.",
    priority: "low",
    currentCounterpartyType: "meter_operator",
    currentCounterpartyId: MOP_INEXOGY.id,
    groundTruth: {
      meter_operator: {
        requires: "Zählernummer 1DZG0040120087 und Marktlokations-ID",
        reveals:
          "Der Smart-Meter-Einbau ist für den 15.07.2026 zwischen 8 und 12 Uhr terminiert. Der Auftrag wurde vom grundzuständigen Messstellenbetreiber übernommen; es ist keine weitere Aktion des Lieferanten nötig.",
      },
    },
  },
};

// ===========================================================================
// Contract termination — call the OLD supplier (Vattenfall) to confirm.
// Intent contract_termination · counterparty SUPPLIER.
// This bundle carries VATTENFALL as its supplier so the seed inserts that row;
// the customer still belongs to Nomos (sup-nomos).
// Brain ⑦ diagnosis + nextStep → update_record → closed.
// ===========================================================================

const ucTermination: CaseBundle = {
  supplier: VATTENFALL,
  dso: STROMNETZ_BERLIN,
  meterOperator: MOP_GMSB,
  marketLocation: {
    id: "51113678842",
    address: "Residenzstraße 30, 13409 Berlin-Reinickendorf",
    dsoId: STROMNETZ_BERLIN.id,
  },
  meter: {
    meterNumber: "1EMH9000090009",
    maloId: "51113678842",
    meterOperatorId: MOP_GMSB.id,
    status: "active",
  },
  customer: {
    id: "cust-termination",
    name: "Malik Meyer",
    email: "malik.meyer@example.de",
    address: "Residenzstraße 30, 13409 Berlin-Reinickendorf",
    billingAddress: "Residenzstraße 30, 13409 Berlin-Reinickendorf",
    status: "active",
    supplierId: NOMOS.id,
    maloId: "51113678842",
  },
  case: {
    id: "case-termination",
    customerId: "cust-termination",
    intent: "contract_termination",
    source: "system",
    title: "Kündigung bestätigen — Vorlieferant",
    description:
      "Confirm a contract termination with the previous supplier (Vattenfall). The old supplier confirms the cancellation for 30.06.2026 was received and accepted, there is no remaining minimum term, and a final invoice will be issued within six weeks.",
    priority: "medium",
    currentCounterpartyType: "supplier",
    currentCounterpartyId: VATTENFALL.id,
    groundTruth: {
      supplier: {
        requires: "Marktlokations-ID und Kundennummer beim Vorlieferanten",
        reveals:
          "Die Kündigung zum 30.06.2026 ist bei uns eingegangen und bestätigt. Es besteht keine Mindestvertragslaufzeit mehr; eine Schlussrechnung wird innerhalb von sechs Wochen erstellt.",
      },
    },
  },
};

// ---------------------------------------------------------------------------
// All bundles, in demo order (clean wins first, negatives + extras after).
// ---------------------------------------------------------------------------

export const CASE_BUNDLES: CaseBundle[] = [
  caseA,
  caseB,
  caseC,
  caseD,
  uc1,
  uc2,
  ucMeterHandoff,
  ucSupplierChange,
  ucGridFee,
  ucSolar,
  ucSmartMeter,
  ucTermination,
  ucReadbackMismatch,
  ucVague,
];

// ---------------------------------------------------------------------------
// Supplier→DSO links derived from fixtures.
// Each bundle pairs a supplier with a DSO (via the bundle's DSO). We deduplicate
// so a supplier that appears in multiple bundles with the same DSO only produces
// one link row.
// ---------------------------------------------------------------------------

function uniqueLinks(
  bundles: CaseBundle[],
): { supplierId: string; dsoId: string }[] {
  const seen = new Set<string>();
  const result: { supplierId: string; dsoId: string }[] = [];
  for (const b of bundles) {
    const key = `${b.supplier.id}:${b.dso.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ supplierId: b.supplier.id, dsoId: b.dso.id });
    }
  }
  return result;
}

export const supplierDsoLinks: { supplierId: string; dsoId: string }[] =
  uniqueLinks(CASE_BUNDLES);
