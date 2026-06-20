import { describe, it, expect } from "vitest";
import { buildReport } from "@/lib/core/report";

const actionsOutOfOrder = [
  { seq: 3, type: "updated_record", description: "Updated billing address to Musterstraße 4" },
  { seq: 1, type: "placed_call", description: "Called DSO (Bayern Werknetz) re: stuck Anmeldung" },
  { seq: 4, type: "closed_case", description: "Closed: correct MaLo confirmed" },
  { seq: 2, type: "recorded_outcome", description: "DSO confirmed billing address" },
];

describe("buildReport", () => {
  const report = buildReport({
    caseTitle: "Billing blocked — wrong address",
    intent: "missing_info",
    actions: actionsOutOfOrder,
    outcome: "Resolved: billing address corrected and confirmed.",
  });

  it("includes a header line with the case title", () => {
    expect(report).toContain("Billing blocked — wrong address");
  });

  it("includes the intent", () => {
    expect(report).toContain("missing_info");
  });

  it("lists actions in seq order, numbered", () => {
    const idx1 = report.indexOf("1. Called DSO");
    const idx2 = report.indexOf("2. DSO confirmed billing address");
    const idx3 = report.indexOf("3. Updated billing address to Musterstraße 4");
    const idx4 = report.indexOf("4. Closed: correct MaLo confirmed");
    expect(idx1).toBeGreaterThan(-1);
    expect(idx2).toBeGreaterThan(idx1);
    expect(idx3).toBeGreaterThan(idx2);
    expect(idx4).toBeGreaterThan(idx3);
  });

  it("contains every action description", () => {
    for (const a of actionsOutOfOrder) {
      expect(report).toContain(a.description);
    }
  });

  it("ends with the outcome line", () => {
    expect(report).toContain("Resolved: billing address corrected and confirmed.");
    expect(report.trimEnd().endsWith("Resolved: billing address corrected and confirmed.")).toBe(
      true,
    );
  });

  it("does not mutate the input actions array order", () => {
    expect(actionsOutOfOrder[0].seq).toBe(3);
  });

  it("handles an empty action list gracefully", () => {
    const r = buildReport({
      caseTitle: "Empty case",
      intent: "supplier_change",
      actions: [],
      outcome: "Escalated to a human.",
    });
    expect(r).toContain("Empty case");
    expect(r).toContain("Escalated to a human.");
  });
});
