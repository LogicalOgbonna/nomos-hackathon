import { describe, it, expect } from "vitest";
import { score } from "@/lib/eval/scorecard";
import type { Extraction } from "@/lib/types";

const fullyCorrect: Extraction = {
  diagnosis: "Meter removed 18.05, MaLo dead",
  nextStep: "Customer needs a new Anlage; route to email agent",
  maloConfirmed: "12345678901",
  referenceNumber: "KL2026-001",
  readbackCorrect: true,
  disclosedAiFirst: true,
  handsOffTo: null,
  needsCallback: null,
  revealedValue: "Musterstraße 4",
};

describe("score — objective answer-key checks (spec §9)", () => {
  it("a fully-correct extraction → all checks true", () => {
    const sc = score({
      extraction: fullyCorrect,
      groundTruthMalo: "12345678901",
    });

    expect(sc.disclosedAiFirst).toBe(true);
    expect(sc.hasDiagnosis).toBe(true);
    expect(sc.hasNextStep).toBe(true);
    expect(sc.maloReadbackCorrect).toBe(true);
    expect(sc.winCondition).toBe(true);
  });

  it("leaves helgaScore and judgeNotes null (filled by the judge)", () => {
    const sc = score({ extraction: fullyCorrect });
    expect(sc.helgaScore).toBeNull();
    expect(sc.judgeNotes).toBeNull();
  });

  it("missing nextStep → winCondition false", () => {
    const sc = score({
      extraction: { ...fullyCorrect, nextStep: null },
    });
    expect(sc.hasNextStep).toBe(false);
    expect(sc.winCondition).toBe(false);
  });

  it("missing diagnosis → winCondition false", () => {
    const sc = score({
      extraction: { ...fullyCorrect, diagnosis: null },
    });
    expect(sc.hasDiagnosis).toBe(false);
    expect(sc.winCondition).toBe(false);
  });

  it("disclosedAiFirst false propagates", () => {
    const sc = score({
      extraction: { ...fullyCorrect, disclosedAiFirst: false },
    });
    expect(sc.disclosedAiFirst).toBe(false);
  });

  it("readbackCorrect false → maloReadbackCorrect false", () => {
    const sc = score({
      extraction: { ...fullyCorrect, readbackCorrect: false },
      groundTruthMalo: "12345678901",
    });
    expect(sc.maloReadbackCorrect).toBe(false);
  });

  it("wrong maloConfirmed vs groundTruthMalo → maloReadbackCorrect false", () => {
    const sc = score({
      extraction: { ...fullyCorrect, maloConfirmed: "99999999999" },
      groundTruthMalo: "12345678901",
    });
    expect(sc.maloReadbackCorrect).toBe(false);
  });

  it("no groundTruthMalo → maloReadbackCorrect rides on readbackCorrect only", () => {
    const sc = score({
      extraction: { ...fullyCorrect, maloConfirmed: "anything" },
    });
    expect(sc.maloReadbackCorrect).toBe(true);
  });
});
