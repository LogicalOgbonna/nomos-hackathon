import { describe, it, expect } from "vitest";
import { pipsFromScorecard, helgaDisplay, callOutcome, laneFor } from "@/lib/ui/derive";

const win = {
  disclosedAiFirst: true,
  hasDiagnosis: true,
  hasNextStep: true,
  maloReadbackCorrect: true,
  winCondition: true,
  helgaScore: 9,
  judgeNotes: null,
};
const partial = {
  disclosedAiFirst: true,
  hasDiagnosis: false,
  hasNextStep: false,
  maloReadbackCorrect: false,
  winCondition: false,
  helgaScore: 4,
  judgeNotes: null,
};

describe("pipsFromScorecard", () => {
  it("maps the four checks to D R Dx N", () => {
    const pips = pipsFromScorecard(win);
    expect(pips).not.toBeNull();
    expect(pips!.map((p) => p.letter)).toEqual(["D", "R", "Dx", "N"]);
    expect(pips!.every((p) => p.ok)).toBe(true);
  });
  it("marks unmet checks as not ok", () => {
    const pips = pipsFromScorecard(partial);
    expect(pips).not.toBeNull();
    expect(pips!.map((p) => p.ok)).toEqual([true, false, false, false]);
  });
  it("returns null for an unscored call", () => {
    expect(pipsFromScorecard(null)).toBeNull();
  });
});

describe("helgaDisplay", () => {
  it("green band at >= 7", () => {
    expect(helgaDisplay(win)).toEqual({ value: "9", color: "green" });
  });
  it("red band below 5", () => {
    expect(helgaDisplay(partial)).toEqual({ value: "4", color: "escalate" });
  });
  it("amber band 5-6", () => {
    expect(helgaDisplay({ ...win, helgaScore: 6 })).toEqual({ value: "6", color: "amber" });
  });
  it("dash when null", () => {
    expect(helgaDisplay({ ...win, helgaScore: null })).toEqual({ value: "—", color: "ink-faint" });
    expect(helgaDisplay(null)).toEqual({ value: "—", color: "ink-faint" });
  });
  it("green floor at exactly 7", () => {
    expect(helgaDisplay({ ...win, helgaScore: 7 })).toEqual({ value: "7", color: "green" });
  });
  it("amber floor at exactly 5", () => {
    expect(helgaDisplay({ ...win, helgaScore: 5 })).toEqual({ value: "5", color: "amber" });
  });
  it("zero is a real score, not a dash", () => {
    expect(helgaDisplay({ ...win, helgaScore: 0 })).toEqual({ value: "0", color: "escalate" });
  });
});

describe("callOutcome", () => {
  it("cleared when winCondition", () => {
    expect(callOutcome(win)).toBe("cleared");
  });
  it("escalated otherwise", () => {
    expect(callOutcome(partial)).toBe("escalated");
    expect(callOutcome(null)).toBe("escalated");
  });
});

describe("laneFor", () => {
  it("passes known states through", () => {
    expect(laneFor("calling")).toBe("calling");
    expect(laneFor("needs_human")).toBe("needs_human");
  });
  it("falls back to open for unknown", () => {
    expect(laneFor("bogus")).toBe("open");
  });
});
