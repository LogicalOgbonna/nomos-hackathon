import { describe, it, expect } from "vitest";
import { decide } from "@/lib/core/brain";
import type { Extraction } from "@/lib/types";

/** A neutral, fully-resolved-but-uninteresting extraction. Override per test. */
function baseExtraction(over: Partial<Extraction> = {}): Extraction {
  return {
    diagnosis: null,
    nextStep: null,
    maloConfirmed: null,
    referenceNumber: null,
    readbackCorrect: true,
    disclosedAiFirst: true,
    handsOffTo: null,
    needsCallback: null,
    revealedValue: null,
    ...over,
  };
}

describe("decide — callback branch", () => {
  it("needsCallback != null → create_reminder / waiting", () => {
    const d = decide({
      intent: "registration_failure",
      counterparty: "dso",
      extraction: baseExtraction({ needsCallback: { days: 7 } }),
    });
    expect(d.actionType).toBe("create_reminder");
    expect(d.nextState).toBe("waiting");
    expect(d.params.days).toBe(7);
    expect(d.rationale).toBeTruthy();
  });
});

describe("decide — handoff to another counterparty", () => {
  it("handsOffTo != null → place_followup_call / calling with counterparty param", () => {
    const d = decide({
      intent: "registration_failure",
      counterparty: "dso",
      extraction: baseExtraction({ handsOffTo: "meter_operator" }),
    });
    expect(d.actionType).toBe("place_followup_call");
    expect(d.nextState).toBe("calling");
    expect(d.params.counterparty).toBe("meter_operator");
    expect(d.rationale).toBeTruthy();
  });
});

describe("decide — escalation", () => {
  it("readbackCorrect === false → escalate_human / needs_human", () => {
    const d = decide({
      intent: "registration_failure",
      counterparty: "dso",
      extraction: baseExtraction({
        readbackCorrect: false,
        diagnosis: "Wrong MaLo",
        nextStep: "Resubmit",
      }),
    });
    expect(d.actionType).toBe("escalate_human");
    expect(d.nextState).toBe("needs_human");
  });

  it("diagnosis flagged as mismatch → escalate_human / needs_human", () => {
    const d = decide({
      intent: "registration_failure",
      counterparty: "dso",
      extraction: baseExtraction({
        diagnosis: "Single-digit MaLo mismatch on read-back",
        nextStep: "needs review",
      }),
    });
    expect(d.actionType).toBe("escalate_human");
    expect(d.nextState).toBe("needs_human");
  });
});

describe("decide — registration_failure resubmit", () => {
  it("registration_failure + revealedValue → retrigger_registration / closed", () => {
    const d = decide({
      intent: "registration_failure",
      counterparty: "dso",
      extraction: baseExtraction({
        revealedValue: "Musterstraße 4",
        diagnosis: "Missing field lived at the DSO",
        nextStep: "Resubmit registration",
      }),
    });
    expect(d.actionType).toBe("retrigger_registration");
    expect(d.nextState).toBe("closed");
    expect(d.params.revealedValue).toBe("Musterstraße 4");
  });
});

describe("decide — missing_info update", () => {
  it("missing_info + revealedValue → update_record / closed", () => {
    const d = decide({
      intent: "missing_info",
      counterparty: "dso",
      extraction: baseExtraction({
        revealedValue: "Musterstraße 4",
        diagnosis: "Wrong billing address on file",
        nextStep: "Update billing address",
      }),
    });
    expect(d.actionType).toBe("update_record");
    expect(d.nextState).toBe("closed");
    expect(d.params.revealedValue).toBe("Musterstraße 4");
  });
});

describe("decide — meter removed handoff email", () => {
  it("diagnosis says meter removed → handoff_email / closed", () => {
    const d = decide({
      intent: "registration_failure",
      counterparty: "dso",
      extraction: baseExtraction({
        diagnosis: "Meter removed (ausgebaut) 18.05, MaLo dead",
        nextStep: "Customer needs a new Anlage",
      }),
    });
    expect(d.actionType).toBe("handoff_email");
    expect(d.nextState).toBe("closed");
  });

  it("diagnosis says new Anlage needed → handoff_email / closed", () => {
    const d = decide({
      intent: "solar_feedin",
      counterparty: "dso",
      extraction: baseExtraction({
        diagnosis: "A new Anlage is required before feed-in",
        nextStep: "Contact customer",
      }),
    });
    expect(d.actionType).toBe("handoff_email");
    expect(d.nextState).toBe("closed");
  });
});

describe("decide — generic resolved", () => {
  it("diagnosis + nextStep present (no special intent) → update_record / closed", () => {
    const d = decide({
      intent: "grid_fee_reduction",
      counterparty: "dso",
      extraction: baseExtraction({
        diagnosis: "Grid fee can be reduced",
        nextStep: "Apply reduced tariff",
      }),
    });
    expect(d.actionType).toBe("update_record");
    expect(d.nextState).toBe("closed");
  });
});

describe("decide — fallthrough", () => {
  it("nothing actionable → escalate_human / needs_human", () => {
    const d = decide({
      intent: "supplier_change",
      counterparty: "dso",
      extraction: baseExtraction(),
    });
    expect(d.actionType).toBe("escalate_human");
    expect(d.nextState).toBe("needs_human");
  });

  it("diagnosis but no next step → escalate_human / needs_human", () => {
    const d = decide({
      intent: "supplier_change",
      counterparty: "dso",
      extraction: baseExtraction({ diagnosis: "Unclear situation" }),
    });
    expect(d.actionType).toBe("escalate_human");
    expect(d.nextState).toBe("needs_human");
  });
});
