import { describe, it, expect } from "vitest";

import { deriveSummary, templateNarrative } from "./summary";
import type { Extraction } from "@/lib/types";

function extraction(over: Partial<Extraction> = {}): Extraction {
  return {
    diagnosis: null,
    nextStep: null,
    maloConfirmed: null,
    referenceNumber: null,
    readbackCorrect: false,
    disclosedAiFirst: true,
    handsOffTo: null,
    needsCallback: null,
    revealedValue: null,
    ...over,
  };
}

describe("deriveSummary", () => {
  it("summarises a fresh case with no history", () => {
    const s = deriveSummary({
      status: "open",
      intent: "supplier_change",
      currentCounterparty: null,
      registrationStatus: null,
      missingFields: [],
      calls: [],
      actions: [],
    });

    expect(s.callsPlaced).toBe(0);
    expect(s.factsLearned).toEqual([]);
    expect(s.openQuestions).toEqual([]);
    expect(s.lastOutcome).toBeNull();
    expect(s.nextAction).toBeNull();
  });

  it("pulls facts and last outcome from a single completed call", () => {
    const s = deriveSummary({
      status: "waiting",
      intent: "registration_failure",
      currentCounterparty: { type: "dso", name: "Netze BW" },
      registrationStatus: "resubmitted",
      missingFields: [],
      calls: [
        {
          counterpartyType: "dso",
          extraction: extraction({
            diagnosis: "MaLo mismatch on file",
            nextStep: "Resubmit with corrected MaLo",
            maloConfirmed: "51238401124",
            referenceNumber: "VG-9981",
          }),
        },
      ],
      actions: [{ type: "placed_call", description: "Called Netze BW" }],
    });

    expect(s.callsPlaced).toBe(1);
    expect(s.factsLearned).toContain("MaLo confirmed: 51238401124");
    expect(s.factsLearned).toContain("Reference number: VG-9981");
    expect(s.lastOutcome).toBe("MaLo mismatch on file → Resubmit with corrected MaLo");
    expect(s.registrationStatus).toBe("resubmitted");
    expect(s.nextAction).toMatch(/wait/i);
  });

  it("flags an unresolved handoff as an open question", () => {
    const s = deriveSummary({
      status: "calling",
      intent: "grid_fee_reduction",
      currentCounterparty: { type: "meter_operator", name: "MSB Süd" },
      registrationStatus: null,
      missingFields: [],
      calls: [
        {
          counterpartyType: "dso",
          extraction: extraction({ handsOffTo: "meter_operator" }),
        },
      ],
      actions: [],
    });

    expect(s.openQuestions.some((q) => /meter_operator/.test(q))).toBe(true);
  });

  it("does not flag a handoff that a later call already followed", () => {
    const s = deriveSummary({
      status: "processing",
      intent: "grid_fee_reduction",
      currentCounterparty: { type: "meter_operator", name: "MSB Süd" },
      registrationStatus: null,
      missingFields: [],
      calls: [
        { counterpartyType: "dso", extraction: extraction({ handsOffTo: "meter_operator" }) },
        { counterpartyType: "meter_operator", extraction: extraction({ diagnosis: "Meter removed" }) },
      ],
      actions: [],
    });

    expect(s.openQuestions.some((q) => /meter_operator/.test(q))).toBe(false);
    expect(s.lastOutcome).toBe("Meter removed");
  });

  it("turns missing fields into open questions and dedupes facts", () => {
    const s = deriveSummary({
      status: "needs_human",
      intent: "missing_info",
      currentCounterparty: null,
      registrationStatus: null,
      missingFields: ["billing_address"],
      calls: [
        { counterpartyType: "supplier", extraction: extraction({ revealedValue: "Musterstr. 1" }) },
        { counterpartyType: "supplier", extraction: extraction({ revealedValue: "Musterstr. 1" }) },
      ],
      actions: [],
    });

    expect(s.openQuestions).toContain("Missing: billing_address");
    expect(s.factsLearned.filter((f) => f === "Revealed: Musterstr. 1")).toHaveLength(1);
    expect(s.nextAction).toMatch(/human/i);
  });
});

describe("templateNarrative", () => {
  it("produces a non-empty deterministic paragraph", () => {
    const s = deriveSummary({
      status: "waiting",
      intent: "registration_failure",
      currentCounterparty: { type: "dso", name: "Netze BW" },
      registrationStatus: "resubmitted",
      missingFields: [],
      calls: [
        {
          counterpartyType: "dso",
          extraction: extraction({ diagnosis: "MaLo mismatch", nextStep: "Resubmit" }),
        },
      ],
      actions: [],
    });

    const a = templateNarrative(s);
    const b = templateNarrative(s);
    expect(a).toBe(b); // deterministic
    expect(a).toMatch(/Netze BW/);
    expect(a.length).toBeGreaterThan(20);
  });

  it("handles an empty case without throwing", () => {
    const s = deriveSummary({
      status: "open",
      intent: "supplier_change",
      currentCounterparty: null,
      registrationStatus: null,
      missingFields: [],
      calls: [],
      actions: [],
    });
    expect(templateNarrative(s)).toMatch(/no calls/i);
  });
});
