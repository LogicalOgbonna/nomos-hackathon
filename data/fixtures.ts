// ---------------------------------------------------------------------------
// U1 — Seed fixtures (typed case definitions).
//
// Each fixture carries a full entity graph (supplier = Nomos, one DSO, one
// meter operator, one MarketLocation/MaLo, one Meter, one Customer) plus a
// `groundTruth` object keyed by counterparty — the clerk's answer key.
//
// Encodes the 3 Nomos demo fixtures (CASE-A/B/C) and our two system-sourced
// cases (UC-1 billing, UC-2 onboarding). See spec §4, §5, §10.
//
// Pure typed data — no DB, no network. `data/seed.ts` consumes this.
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
// Shared supplier — Nomos is the single self-supplier across all fixtures.
// ---------------------------------------------------------------------------

const NOMOS: SupplierFixture = {
  id: "sup-nomos",
  name: "Nomos Energy GmbH",
  phone: "+12088235038",
  isSelf: true,
};

// ---------------------------------------------------------------------------
// CASE-A — "Marktlokation nimmt nicht teil" (meter removed → MaLo dead).
// Counterparty: DSO. Resolution: hand off to email agent (customer must be
// contacted for a new Anlage). reveals carries the diagnosis; directsTo null.
// ---------------------------------------------------------------------------

const caseA: CaseBundle = {
  supplier: NOMOS,
  dso: {
    id: "dso-bayern",
    name: "Bayern Werknetz",
    phone: "+4989000000001",
    ivrMenu: [
      { digit: "1", label: "Netzanmeldung" },
      { digit: "2", label: "Marktkommunikation" },
    ],
  },
  meterOperator: {
    id: "mop-bayern",
    name: "Bayern Messdienst GmbH",
    phone: "+4989000000101",
  },
  marketLocation: {
    id: "50312478901",
    address: "Musterstraße 4, Mainz-Kastel",
    dsoId: "dso-bayern",
  },
  meter: {
    meterNumber: "1ESY9000010001",
    maloId: "50312478901",
    meterOperatorId: "mop-bayern",
    status: "construction",
  },
  customer: {
    id: "cust-a",
    name: "Anna Albrecht",
    email: "anna.albrecht@example.de",
    address: "Musterstraße 4, Mainz-Kastel",
    billingAddress: "Musterstraße 4, Mainz-Kastel",
    status: "active",
    supplierId: "sup-nomos",
    maloId: "50312478901",
  },
  case: {
    id: "case-a",
    customerId: "cust-a",
    intent: "registration_failure",
    source: "system",
    title: "Marktlokation nimmt nicht teil",
    priority: "high",
    currentCounterpartyType: "dso",
    currentCounterpartyId: "dso-bayern",
    registrationStatus: "failed",
    missingFields: null,
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID und Zählernummer",
        // Meter removed 18.05 → MaLo dead → a new Anlage is required, which
        // means the customer must be contacted. We resolve via the email-agent
        // hand-off (directsTo stays null — not another phone counterparty).
        reveals:
          "Der Zähler 1ESY9000010001 wurde am 18.05. ausgebaut, die Marktlokation 50312478901 ist stillgelegt. Es wird eine neue Anlage benötigt; bitte den Kunden kontaktieren.",
        directsTo: null,
      },
    },
  },
};

// ---------------------------------------------------------------------------
// CASE-B — "Reminder/Nachfassen" (received but unprocessed; call back in 7d).
// Counterparty: DSO. Resolution: create_reminder → waiting. callbackDays = 7.
// ---------------------------------------------------------------------------

const caseB: CaseBundle = {
  supplier: NOMOS,
  dso: {
    id: "dso-rheinland",
    name: "Rheinland Netz AG",
    phone: "+4922100000001",
    ivrMenu: [{ digit: "1", label: "Lieferantenwechsel" }],
  },
  meterOperator: {
    id: "mop-rheinland",
    name: "Rheinland Messstellenbetrieb GmbH",
    phone: "+4922100000101",
  },
  marketLocation: {
    id: "48820037615",
    address: "Musterstraße 211, Köln-Ehrenfeld",
    dsoId: "dso-rheinland",
  },
  meter: {
    meterNumber: "1EMH9000020002",
    maloId: "48820037615",
    meterOperatorId: "mop-rheinland",
    status: "active",
  },
  customer: {
    id: "cust-b",
    name: "Bernd Bauer",
    email: "bernd.bauer@example.de",
    address: "Musterstraße 211, Köln-Ehrenfeld",
    billingAddress: "Musterstraße 211, Köln-Ehrenfeld",
    status: "active",
    supplierId: "sup-nomos",
    maloId: "48820037615",
  },
  case: {
    id: "case-b",
    customerId: "cust-b",
    intent: "registration_failure",
    source: "system",
    title: "Reminder / Nachfassen",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: "dso-rheinland",
    registrationStatus: "pending",
    missingFields: null,
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID",
        reveals:
          "Die Anmeldung ist eingegangen, aber noch nicht bearbeitet. Bitte in 7 Tagen erneut anrufen. Vorgangsnummer KL2026-0042.",
        callbackDays: 7,
      },
    },
  },
};

// ---------------------------------------------------------------------------
// CASE-C — "MaLo-Ident" (address ambiguous; correct MaLo revealed after the
// agent gives the meter number). Counterparty: DSO. Resolution: update_record.
// ---------------------------------------------------------------------------

const caseC: CaseBundle = {
  supplier: NOMOS,
  dso: {
    id: "dso-elbe",
    name: "Elbe Energienetze GmbH",
    phone: "+4940000000001",
    ivrMenu: [{ digit: "1", label: "Netzanschluss" }],
  },
  meterOperator: {
    id: "mop-elbe",
    name: "Elbe Messstellenbetrieb GmbH",
    phone: "+4940000000101",
  },
  marketLocation: {
    id: "71005523498",
    address: "Musterweg 28a, Hamburg-Altona",
    dsoId: "dso-elbe",
  },
  meter: {
    meterNumber: "1ESY9000030003",
    maloId: "71005523498",
    meterOperatorId: "mop-elbe",
    status: "active",
  },
  customer: {
    id: "cust-c",
    name: "Clara Conrad",
    email: "clara.conrad@example.de",
    address: "Musterweg 28a, Hamburg-Altona",
    billingAddress: "Musterweg 28a, Hamburg-Altona",
    status: "active",
    supplierId: "sup-nomos",
    maloId: "71005523498",
  },
  case: {
    id: "case-c",
    customerId: "cust-c",
    intent: "registration_failure",
    source: "system",
    title: "MaLo-Ident",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: "dso-elbe",
    registrationStatus: "failed",
    missingFields: null,
    groundTruth: {
      dso: {
        // The clerk only resolves the MaLo once the agent supplies the meter
        // number (the disambiguating key).
        requires: "Zählernummer 1ESY9000030003 (Adresse ist nicht eindeutig)",
        reveals:
          "Zur angegebenen Zählernummer gehört die Marktlokation 71005523498. Bitte digit-by-digit zurücklesen.",
      },
    },
  },
};

// ---------------------------------------------------------------------------
// UC-1 — Billing blocked, wrong billing address (missing_info, system).
// Customer's billingAddress is wrong on file; DSO reveals the correct one.
// Counterparty: DSO. Resolution: update_record(billing_address).
// ---------------------------------------------------------------------------

const uc1: CaseBundle = {
  supplier: NOMOS,
  dso: {
    id: "dso-mainz",
    name: "Mainz Netze GmbH",
    phone: "+4961310000001",
    ivrMenu: [{ digit: "1", label: "Abrechnung" }],
  },
  meterOperator: {
    id: "mop-mainz",
    name: "Mainz Messstellenbetrieb GmbH",
    phone: "+4961310000101",
  },
  marketLocation: {
    id: "50312478902",
    address: "Musterstraße 4, 55252 Mainz-Kastel",
    dsoId: "dso-mainz",
  },
  meter: {
    meterNumber: "1ESY9000040004",
    maloId: "50312478902",
    meterOperatorId: "mop-mainz",
    status: "active",
  },
  customer: {
    id: "cust-uc1",
    name: "Dieter Diehl",
    email: "dieter.diehl@example.de",
    address: "Musterstraße 4, 55252 Mainz-Kastel",
    // Wrong on file — this is what the case must fix.
    billingAddress: "Altestraße 99, 55252 Mainz-Kastel",
    status: "active",
    supplierId: "sup-nomos",
    maloId: "50312478902",
  },
  case: {
    id: "case-uc1",
    customerId: "cust-uc1",
    intent: "missing_info",
    source: "system",
    title: "Abrechnung blockiert — falsche Rechnungsadresse",
    priority: "medium",
    currentCounterpartyType: "dso",
    currentCounterpartyId: "dso-mainz",
    registrationStatus: null,
    missingFields: null,
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID und Identitätsabgleich",
        reveals:
          "Die korrekte Rechnungsadresse lautet: Musterstraße 4, 55252 Mainz-Kastel.",
      },
    },
  },
};

// ---------------------------------------------------------------------------
// UC-2 — Onboarding failed, missing field lives at the DSO
// (registration_failure, system). missingFields=["lieferbeginn"]; DSO reveals
// the missing Lieferbeginn date. Resolution: update_record → retrigger.
// ---------------------------------------------------------------------------

const uc2: CaseBundle = {
  supplier: NOMOS,
  dso: {
    id: "dso-spree",
    name: "Spree Netz GmbH",
    phone: "+4930000000201",
    ivrMenu: [{ digit: "1", label: "Netzanmeldung" }],
  },
  meterOperator: {
    id: "mop-spree",
    name: "Spree Messstellenbetrieb GmbH",
    phone: "+4930000000301",
  },
  marketLocation: {
    id: "60044122780",
    address: "Musterallee 12, 10115 Berlin-Mitte",
    dsoId: "dso-spree",
  },
  meter: {
    meterNumber: "1ESY9000050005",
    maloId: "60044122780",
    meterOperatorId: "mop-spree",
    status: "active",
  },
  customer: {
    id: "cust-uc2",
    name: "Eva Engel",
    email: "eva.engel@example.de",
    address: "Musterallee 12, 10115 Berlin-Mitte",
    billingAddress: "Musterallee 12, 10115 Berlin-Mitte",
    status: "active",
    supplierId: "sup-nomos",
    maloId: "60044122780",
  },
  case: {
    id: "case-uc2",
    customerId: "cust-uc2",
    intent: "registration_failure",
    source: "system",
    title: "Onboarding fehlgeschlagen — Lieferbeginn fehlt",
    priority: "high",
    currentCounterpartyType: "dso",
    currentCounterpartyId: "dso-spree",
    registrationStatus: "failed",
    missingFields: ["lieferbeginn"],
    groundTruth: {
      dso: {
        requires: "Marktlokations-ID und Zählernummer",
        reveals: "Der Lieferbeginn ist der 01.07.2026.",
      },
    },
  },
};

// ---------------------------------------------------------------------------
// All bundles, in demo order.
// ---------------------------------------------------------------------------

export const CASE_BUNDLES: CaseBundle[] = [caseA, caseB, caseC, uc1, uc2];

// ---------------------------------------------------------------------------
// Supplier→DSO links derived from fixtures.
// Each bundle pairs a supplier with a DSO (via the MaLo's dsoId). We
// deduplicate so a supplier that appears in multiple bundles with the same
// DSO only produces one link row.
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
